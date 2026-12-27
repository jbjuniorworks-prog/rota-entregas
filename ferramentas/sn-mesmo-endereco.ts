// A porta antiga de um S/N copiada para a chave nova do endereço que a entregou (27/12, Luan: "Esse endereço já foi
// verificado, porque ainda está aparecendo para verificar?"). A regra e o porquê estão em
// app/src/logica/snMesmoEndereco.ts. Copia, não move: a chave antiga fica, e segue estimando para os outros S/N do CEP.
//
// A saída tem chaves com o complemento das entregas: fica no terminal, nunca no git.
// Uso: npm run sn-mesmo-endereco                        (prévia, só leitura)
//      npm run sn-mesmo-endereco -- gravar              (copia, e guarda os ids das cópias num arquivo fora do git)
//      npm run sn-mesmo-endereco -- desfazer <arquivo>  (apaga as cópias daquele arquivo)
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {ambiente, api} from './banco.mjs';
import {type ComentarioAntigo, type MarcaAntiga, type PassagemAntiga, planoDasSnAntigas} from '../app/src/logica/snMesmoEndereco';
import {chaveLugar} from '../app/src/logica/texto';

type Linha = Record<string, unknown> & {id: number; chave_lugar: string};
const chamar = api(ambiente());
const [modo, arquivo] = process.argv.slice(2);
const PASTA = join(process.env.LOCALAPPDATA || homedir(), 'rota-entregas');

if (modo === 'desfazer') {
  if (!arquivo) throw new Error('diga o arquivo: npm run sn-mesmo-endereco -- desfazer <arquivo>');
  const feito = JSON.parse(readFileSync(arquivo, 'utf8')) as Record<string, number[]>;
  for (const tabela of ['comentarios', 'correcoes', 'observacoes']) {
    const ids = feito[tabela] || [];
    if (ids.length) await chamar(`/rest/v1/${tabela}?id=in.(${ids.join(',')})`, {method: 'DELETE'});
    console.log(`${tabela}: ${ids.length} cópia(s) apagada(s)`);
  }
  process.exit(0);
}

// PostgREST devolve 1000 linhas e cala: pagina sempre
async function todas<T>(tabela: string, filtro: string): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const parte = await chamar(`/rest/v1/${tabela}?select=*&${filtro}&order=id`, {headers: {Range: `${de}-${de + 999}`}}) as T[];
    out.push(...parte);
    if (parte.length < 1000) return out;
  }
}

const antiga = 'chave_lugar=like.*%7Csn';
const [passagens, marcas, comentarios, pacotes] = await Promise.all([
  todas<Linha & PassagemAntiga>('observacoes', antiga), todas<Linha & MarcaAntiga>('correcoes', antiga),
  todas<Linha & ComentarioAntigo>('comentarios', antiga), todas<{endereco: string; bairro: string | null}>('pacotes', antiga),
]);

// o bairro da passagem: o do pacote de mesmo endereço, ou o pedaço antes do CEP (como em previa-sn.ts)
function bairroDe(endereco: string): string {
  const p = pacotes.find(x => x.endereco === endereco && x.bairro);
  if (p) return p.bairro!;
  const partes = endereco.split(',').map(s => s.trim());
  const i = partes.findIndex(s => /^CEP\b/i.test(s));
  return i > 0 ? partes[i - 1] : '';
}
const chaveNova = (p: PassagemAntiga) => p.endereco ? chaveLugar(p.endereco, bairroDe(p.endereco), '') : null;

const novas = [...new Set(passagens.map(chaveNova).filter((k): k is string => !!k))];
const portas = novas.length ? await chamar('/rest/v1/rpc/posicoes_com', {method: 'POST', body: JSON.stringify({chaves: novas, incluir: null})}) as {chave_lugar: string}[] : [];
const plano = planoDasSnAntigas(passagens, marcas, comentarios, chaveNova, new Set(portas.map(p => p.chave_lugar)));

console.log(`Chave antiga "CEP|sn": ${passagens.length} passagem(ns), ${marcas.length} marca(s), ${comentarios.length} comentário(s).`);
console.log(`Vão para a chave nova do endereço: ${plano.passagens.length} passagem(ns), ${plano.marcas.length} marca(s), ${plano.comentarios.length} comentário(s).`);
console.log('Ficam só na antiga:');
for (const [motivo, n] of Object.entries(plano.ficam)) console.log(`  ${n}: ${motivo}`);
const porChave = new Map<string, {p: number; m: number; c: number}>();
const conta = (k: string, t: 'p' | 'm' | 'c') => { const x = porChave.get(k) || {p: 0, m: 0, c: 0}; x[t]++; porChave.set(k, x); };
plano.passagens.forEach(x => conta(x.nova, 'p')); plano.marcas.forEach(x => conta(x.nova, 'm')); plano.comentarios.forEach(x => conta(x.nova, 'c'));
console.log(`\nPor chave nova (${porChave.size}):`);
for (const [k, x] of [...porChave].sort()) console.log(`  ${k}: ${x.p} passagem(ns), ${x.m} marca(s), ${x.c} comentário(s)`);

if (modo !== 'gravar') {
  console.log('\nPrévia: nada foi gravado. Para copiar: npm run sn-mesmo-endereco -- gravar');
  process.exit(0);
}

// a cópia: a linha inteira, com a chave nova; o que o índice único já tem na chave nova (a passagem do dia, o comentário
// do motorista) fica com o que está lá
const copiar = async (tabela: string, linhas: Linha[], itens: {id: number; nova: string}[], unico: string | null) => {
  const corpo = itens.map(({id, nova}) => {
    const {id: _, ...resto} = linhas.find(l => l.id === id)!;
    return {...resto, chave_lugar: nova};
  });
  if (!corpo.length) return [];
  const feitas = await chamar(`/rest/v1/${tabela}${unico ? `?on_conflict=${unico}` : ''}`, {
    method: 'POST', body: JSON.stringify(corpo),
    headers: {Prefer: `return=representation${unico ? ',resolution=ignore-duplicates' : ''}`},
  }) as {id: number}[];
  return feitas.map(f => f.id);
};
// O gatilho do separar sozinho (046) roda em cada passagem copiada, e não separa nada: ele só age quando a chave já tem
// porta confirmada em outro lugar, e chave nova com porta fica fora do plano.
const feito = {
  quando: new Date().toISOString(),
  correcoes: await copiar('correcoes', marcas, plano.marcas, null),
  observacoes: await copiar('observacoes', passagens, plano.passagens, 'chave_lugar,motorista_id,dia'),
  comentarios: await copiar('comentarios', comentarios, plano.comentarios, 'chave_lugar,motorista_id'),
};
mkdirSync(PASTA, {recursive: true});
const saida = join(PASTA, `sn-mesmo-endereco-${feito.quando.replace(/[:.]/g, '-')}.json`);
writeFileSync(saida, JSON.stringify(feito, null, 2));
console.log(`\nGravado: ${feito.correcoes.length} marca(s), ${feito.observacoes.length} passagem(ns), ${feito.comentarios.length} comentário(s).`);
console.log(`Para desfazer: npm run sn-mesmo-endereco -- desfazer "${saida}"`);
