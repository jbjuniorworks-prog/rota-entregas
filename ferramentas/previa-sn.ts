// Prévia da regravação das portas S/N (21/12), só leitura: não grava nada no banco.
//
// Até 21/12 a porta de um S/N com CEP era "CEP|sn", uma só para todo S/N do CEP; desde então é "CEP|sn|<complemento>"
// (app/src/logica/texto.ts, chaveLugar). O que já está gravado na chave antiga fica lá, e o celular só o usa como
// estimativa (portaEmprestada.ts). Esta prévia mostra o que uma regravação faria, para o dono decidir antes:
// - cada passagem (observacoes) leva o endereço escrito: vai para a chave nova dele;
// - cada marca (correcoes) não leva endereço: só vai para uma chave nova quando há uma entrega candidata só (a do
//   mesmo motorista no mesmo dia, ou de qualquer um no dia, se a marca é de quem administra), e com um complemento que
//   diga a porta. Senão fica intacta, por dúvida, com o motivo;
// - e o que muda nos pinos: para cada chave nova, se ganha porta própria ou fica com a antiga como estimativa,
//   separando o que se comparou com o ponto da Shopee, o que só com o GPS da entrega e o que com nenhum dos dois.
//   Os lados dos 300 m só contam os casos com o ponto da Shopee gravado.
//
// A saída tem endereços de clientes: fica no terminal, nunca no git.
// Uso: npm run previa-sn                  (o relatório)
//      npm run previa-sn -- 49004360      (só as chaves deste CEP)
import {ambiente, api} from './banco.mjs';
import {haversine} from '../app/src/logica/geo';
import {LIMITE_EMPRESTADA} from '../app/src/logica/portaEmprestada';
import {chaveLugar, chavesAntigasSn, ehChaveAntigaSn} from '../app/src/logica/texto';

type Ponto = {lat: number; lng: number};
type Marca = Ponto & {id: number; chave_lugar: string; motorista_id: string; criado_em: string; da_entrega: boolean | null; estimada: boolean | null; pendente: boolean | null; disputa: boolean | null};
type Passagem = Ponto & {id: number; chave_lugar: string; motorista_id: string; criado_em: string; endereco: string | null; no_pino: boolean | null; recusada: boolean | null};
type Pacote = {id: number; rota_id: string; chave_lugar: string; endereco: string; bairro: string | null; cep: string | null; linha: Ponto | null; entregue_em: string | null; parada: number | null};
type Porta = Ponto & {chave_lugar: string; situacao: string; fonte: string | null};

const CIDADE = '';
const so = process.argv[2] && /^\d{8}$/.test(process.argv[2]) ? process.argv[2] : null;
const chamar = api(ambiente());
const dia = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {timeZone: 'America/Maceio', hour: '2-digit', minute: '2-digit'});
const metros = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m)} m`;

// PostgREST devolve 1000 linhas e cala: pagina sempre
async function todas<T>(tabela: string, filtro: string): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const parte = await chamar(`/rest/v1/${tabela}?select=*&${filtro}&order=id`, {headers: {Range: `${de}-${de + 999}`}}) as T[];
    out.push(...parte);
    if (parte.length < 1000) return out;
  }
}

// o bairro do texto da passagem: o do pacote de mesmo endereço, ou o pedaço antes do CEP
function bairroDe(endereco: string, pacotes: Pacote[]): string {
  const p = pacotes.find(x => x.endereco === endereco && x.bairro);
  if (p) return p.bairro!;
  const partes = endereco.split(',').map(s => s.trim());
  const i = partes.findIndex(s => /^CEP\b/i.test(s));
  return i > 0 ? partes[i - 1] : '';
}
const chaveNova = (endereco: string, bairro: string) => chaveLugar(endereco, bairro, CIDADE);
// o pacote guarda o CEP à parte, e o endereço escrito pode vir sem ele: o celular calcula com os dois
const textoDo = (p: Pacote) => !p.cep || /\bCEP\b/i.test(p.endereco) ? p.endereco : `${p.endereco}, CEP ${p.cep}`;

const sn = 'chave_lugar=like.*%7Csn';
const [marcas, passagens, pacotes, perfis, rotas] = await Promise.all([
  todas<Marca>('correcoes', sn), todas<Passagem>('observacoes', sn), todas<Pacote>('pacotes', sn),
  todas<{id: string; nome: string; papel: string}>('perfis', 'id=not.is.null'), todas<{id: string; motorista_id: string; dia: string}>('rotas', 'id=not.is.null'),
]);
const separadasM = await todas<Marca>('correcoes', 'chave_lugar=like.*%7Csn%7C*');
const separadasP = await todas<Passagem>('observacoes', 'chave_lugar=like.*%7Csn%7C*');
const nome = (id: string) => perfis.find(p => p.id === id)?.nome.split(' ')[0] || id.slice(0, 8);
const admin = (id: string) => perfis.find(p => p.id === id)?.papel === 'admin';
const rotaDe = new Map(rotas.map(r => [r.id, r]));
const doCep = (k: string) => !so || k.startsWith(so);

const antigas = [...new Set([...marcas, ...passagens, ...pacotes].map(x => x.chave_lugar).filter(k => ehChaveAntigaSn(k) && doCep(k)))].sort();
const portas: Porta[] = antigas.length ? await chamar('/rest/v1/rpc/posicoes_com', {method: 'POST', body: JSON.stringify({chaves: antigas, incluir: null})}) as Porta[] : [];

const total = {marcasVao: 0, marcasFicam: 0, motivos: {} as Record<string, number>, passagensVao: 0, passagensFicam: 0,
  propria: 0, estimados: 0, naShopee: 0, soConferir: 0, shopeePerto: 0, shopeeLonge: 0, soGps: 0, nenhum: 0};
const linhas: string[] = [];

for (const k of antigas) {
  const porta = portas.find(p => p.chave_lugar === k);
  const ps = pacotes.filter(p => p.chave_lugar === k);
  linhas.push('', `${k} - porta de hoje: ${porta ? `${porta.situacao}${porta.fonte ? ` (${porta.fonte})` : ''} em ${porta.lat.toFixed(5)}, ${porta.lng.toFixed(5)}` : 'nenhuma'}`);
  const novaDoPacote = (p: Pacote) => chaveNova(textoDo(p), p.bairro || '');
  const paraNova = new Map<string, {marcas: number[]; passagens: number[]}>();
  const leva = (nova: string, tipo: 'marcas' | 'passagens', id: number) => {
    if (!paraNova.has(nova)) paraNova.set(nova, {marcas: [], passagens: []});
    paraNova.get(nova)![tipo].push(id);
  };

  // as marcas: sem endereço, só com uma entrega candidata e complemento que diga a porta
  for (const m of marcas.filter(x => x.chave_lugar === k)) {
    const d = dia(m.criado_em);
    const candidatas = ps.filter(p => p.entregue_em && dia(p.entregue_em) === d && (admin(m.motorista_id) || rotaDe.get(p.rota_id)?.motorista_id === m.motorista_id));
    const novas = [...new Set(candidatas.map(novaDoPacote))];
    const tipo = [m.da_entrega ? 'da entrega' : '', m.estimada ? 'estimada' : '', m.pendente ? 'pendente' : '', m.disputa ? 'disputa' : '', admin(m.motorista_id) ? 'admin' : ''].filter(Boolean).join(', ');
    const quem = `#${m.id} ${nome(m.motorista_id)} ${d} ${hora(m.criado_em)}${tipo ? ` [${tipo}]` : ''}`;
    const motivo = !candidatas.length ? 'nenhuma entrega candidata no dia' : novas.length > 1 ? `${novas.length} entregas candidatas com complementos diferentes`
      : !novas[0] ? 'a entrega candidata não tem chave' : novas[0].endsWith('|-') ? 'o complemento da entrega não diz a porta' : '';
    if (motivo) {
      linhas.push(`  marca ${quem}: fica intacta (${motivo})`);
      total.marcasFicam++;
      total.motivos[motivo.replace(/^\d+ /, 'N ')] = (total.motivos[motivo.replace(/^\d+ /, 'N ')] || 0) + 1;
    } else {
      const p = candidatas[0];
      linhas.push(`  marca ${quem}: vai para ${novas[0]} (a entrega da P${p.parada ?? '?'} às ${hora(p.entregue_em!)})`);
      leva(novas[0]!, 'marcas', m.id);
      total.marcasVao++;
    }
  }

  // as passagens: o endereço escrito diz a chave nova
  for (const o of passagens.filter(x => x.chave_lugar === k)) {
    const quem = `#${o.id} ${nome(o.motorista_id)} ${dia(o.criado_em)} ${hora(o.criado_em)}${o.no_pino ? ' [no pino]' : ''}${o.recusada ? ' [recusada]' : ''}`;
    const nova = o.endereco ? chaveNova(o.endereco, bairroDe(o.endereco, ps)) : null;
    if (!nova || ehChaveAntigaSn(nova)) {
      linhas.push(`  passagem ${quem}: fica (${o.endereco ? 'o endereço não dá chave nova' : 'sem endereço'})`);
      total.passagensFicam++;
    } else {
      linhas.push(`  passagem ${quem}: vai para ${nova}`);
      leva(nova, 'passagens', o.id);
      total.passagensVao++;
    }
  }

  // os pinos, por chave nova dos pacotes que faltam entregar ou que já foram
  const porNova = new Map<string, Pacote[]>();
  for (const p of ps) { const n = novaDoPacote(p); if (n) porNova.set(n, [...(porNova.get(n) || []), p]); }
  for (const [nova, grupo] of [...porNova].sort()) {
    const veio = paraNova.get(nova);
    const ent = grupo.filter(p => p.entregue_em).length;
    // a porta antiga contra o ponto da Shopee, ou, sem ele, contra o GPS das entregas deste complemento
    const shopee = grupo.find(p => p.linha)?.linha;
    const gps = passagens.filter(o => o.endereco && !o.recusada && chaveNova(o.endereco, bairroDe(o.endereco, ps)) === nova);
    let contra = 'sem ponto para comparar';
    if (!porta) contra = 'sem porta antiga';
    else if (shopee) {
      const m = haversine(shopee, porta);
      contra = `a porta antiga a ${metros(m)} do ponto da Shopee`;
      if (m <= LIMITE_EMPRESTADA) total.shopeePerto++; else total.shopeeLonge++;
    } else if (gps.length) {
      const ms = gps.map(o => haversine(o, porta)).sort((a, b) => a - b);
      contra = `sem ponto da Shopee; a porta antiga a ${metros(ms[0])}${ms.length > 1 ? ` a ${metros(ms[ms.length - 1])}` : ''} do GPS da entrega`;
      total.soGps++;
    } else total.nenhum++;
    const depois = veio ? (total.propria++, `ganha porta própria (${veio.marcas.length} marca(s), ${veio.passagens.length} passagem(ns))`)
      : !porta ? 'nada muda'
      : shopee && haversine(shopee, porta) <= LIMITE_EMPRESTADA ? (total.estimados++, 'estimado na porta antiga, até alguém entregar')
      : shopee ? (total.naShopee++, 'fica no ponto da Shopee, a porta antiga só em Conferir')
      : (total.soConferir++, 'fica no ponto da busca, a porta antiga só em Conferir');
    linhas.push(`  pino ${nova} (${grupo.length} pacote(s), ${ent} entregue(s)): ${depois}; ${contra}`);
  }
}

// as separadas de antes (CEP|sn|<complemento antigo>): o celular já as lê como a chave nova, quando batem com um pacote
const antigaSeparada = (k: string) => {
  const p = pacotes.find(x => chavesAntigasSn({texto: textoDo(x), bairro: x.bairro || ''}, CIDADE)?.separada === k);
  return p ? chaveNova(textoDo(p), p.bairro || '') : null;
};
// as "r|rua|sn|bairro|cidade" são pela rua, sem CEP, e não mudam
const separadas = [...new Set([...separadasM, ...separadasP].map(x => x.chave_lugar).filter(k => /^\d{8}\|sn\|/.test(k) && doCep(k)))].sort();
const lidas = separadas.map(k => [k, antigaSeparada(k)] as const);

console.log('Prévia da chave do S/N, só leitura: nada foi gravado.');
console.log(`\nChaves antigas "CEP|sn"${so ? ` do CEP ${so}` : ''}: ${antigas.length}`);
console.log(`Marcas: ${total.marcasVao} iriam para uma chave nova, ${total.marcasFicam} ficariam intactas por dúvida`);
for (const [m, n] of Object.entries(total.motivos)) console.log(`  ${n}: ${m}`);
console.log(`Passagens: ${total.passagensVao} iriam para a chave nova do endereço delas, ${total.passagensFicam} ficariam`);
console.log('Pinos, por chave nova (os pacotes de cada complemento):');
console.log(`  depois: ${total.propria} ganham porta própria; das sem porta própria, ${total.estimados} estimados na porta antiga, ${total.naShopee} no ponto da Shopee, ${total.soConferir} no ponto da busca`);
console.log('  a porta antiga comparada:');
console.log(`    com o ponto da Shopee: ${total.shopeePerto} a até ${LIMITE_EMPRESTADA} m, ${total.shopeeLonge} a mais`);
console.log(`    só com o GPS da entrega (sem ponto da Shopee, fora dos lados dos ${LIMITE_EMPRESTADA} m): ${total.soGps}`);
console.log(`    com nenhum dos dois: ${total.nenhum}`);
console.log(`Separadas de antes ("CEP|sn|<complemento>", gravadas até 21/12): ${separadas.length}, ${lidas.filter(([, n]) => n).length} já lidas pelo celular como a chave nova (nada a regravar)`);
for (const [k, n] of lidas) console.log(`  ${k} -> ${n ?? 'nenhum pacote bate: fica como está'}`);
console.log('\nPor chave antiga:');
console.log(linhas.join('\n'));
