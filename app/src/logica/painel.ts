// O painel do dia no Admin (dono, 19/10): os números de hoje e cada rota com a sua situação.
// Puro de propósito, para a regra ser testada sem nuvem.

export type Situacao = 'terminou' | 'na rua' | 'parada' | 'não começou';

// Sem entregar há mais que isto, com pacotes por fazer: o César de 19/10 parou às 12:58 com 14 de
// 121 e nada mais chegou.
export const PARADA_MIN = 60;

export interface RotaDoDia {
  id: string;
  motorista: string;
  arquivo: string | null;
  criado_em?: string;
  motorista_id?: string;
  // o número da rota na Shopee (AT…): o mesmo é a mesma lista; outro é outra rota, com qualquer nome de arquivo
  at_id?: string | null;
  // na conta de quem administra entra planilha dos outros de propósito
  doAdmin?: boolean;
}

// Marcação gravada por quem administra: é o que faz uma rota da conta dele ser de verdade.
export interface MarcaDoAdmin {
  motorista_id: string;
  chave_lugar: string;
  criado_em: string;
}

export interface OpcoesDoDia {
  agora?: number;
  motoristas?: string[];
  marcasDoAdmin?: MarcaDoAdmin[];
  // chaves que a nuvem já sabe onde ficam, verificadas ou não: o celular do motorista as recebe
  comPosicao?: ReadonlySet<string>;
}

export interface PacoteDoDia {
  rota_id: string;
  chave_lugar: string | null;
  endereco: string;
  entregue_em: string | null;
  bairro?: string | null;
  lat?: number | null;
  lng?: number | null;
}

// Parada por fazer sem pino na rota do motorista: não encontrada na busca. Uma por endereço.
export interface SemLocal {
  rota_id: string;
  motorista: string;
  endereco: string;
  bairro: string;
  chave: string | null;
  pacotes: number;
}

export interface LinhaDoDia extends RotaDoDia {
  pacotes: number;
  entregues: number;
  enderecos: number;
  verificados: number;
  ultima: string | null;
  situacao: Situacao;
  // há quanto tempo parada, em minutos
  parada: number;
}

// "outro motorista" diz só o que o nome do arquivo tem: as palavras que batem com o primeiro nome
// de algum motorista e quem tem esse primeiro nome. Mais de uma pessoa possível é ambíguo, e a tela
// diz isso em vez de escolher uma (antes ficava a primeira da lista).
export type Suspeita = {tipo: 'outro dia'; dia: string} | {tipo: 'outro motorista'; palavras: string[]; nomes: string[]} | {tipo: 'repetida'};

// Outra rota de hoje que é a mesma: pelo AT quando as duas o têm; sem ele, só pelo nome do arquivo, que não prova
// que a lista é a mesma.
export interface Parecida {
  motorista: string;
  criado_em: string | null;
  entregues: number;
}

export interface ParaConferir extends LinhaDoDia {
  suspeita: Suspeita;
  // "outro motorista" com uma pessoa só: a rota de mesmo nome na conta dela, ou null se não há.
  // "repetida": a outra, a que fica. Nos outros casos, ausente.
  parecida?: Parecida | null;
  // para ver a rota no mapa; não entram em `pontos`, que são os do dia
  pontos: PacoteDoDia[];
}

export interface Dia {
  linhas: LinhaDoDia[];
  // fora dos números: planilha de outro dia, de outro motorista ou aberta de novo, sem entrega
  paraConferir: ParaConferir[];
  semLocal: SemLocal[];
  // para o mapa do dia
  pontos: PacoteDoDia[];
  pacotes: number;
  entregues: number;
  enderecos: number;
  verificados: number;
  naRua: number;
}

export const hojeEmMaceio = (agora = Date.now()) => new Date(agora).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
// O primeiro dia de "os últimos N dias", no dia de Maceió, que é o de `rotas.dia` e `uso_dos_botoes.dia`. O dia em
// UTC (toISOString) já é o seguinte depois das 21h, e a janela perdia o dia mais antigo (revisão de 25/12).
export const desdeEmMaceio = (dias: number, agora = Date.now()) => hojeEmMaceio(agora - dias * 864e5);
// Maceió não tem horário de verão: o dia começa às 03:00 UTC
export const inicioDeHojeEmMaceio = (agora = Date.now()) => new Date(hojeEmMaceio(agora) + 'T00:00:00-03:00').toISOString();

// Luan, 20/12: "Porque Jeferson está entregando mas não tá aparecendo o mapa dele aqui pro admin?". Ele abriu a planilha
// em 19/12 às 13:24 e entregou os 107 pacotes em 20/12; a rota tem o dia em que abriu, e o painel só pegava a de hoje.
// Medido em 21/12: 2 de 221 rotas com entrega, desde 01/10, tiveram a maior parte delas em outro dia. Entra no dia de
// hoje a rota de até ROTA_DE_ANTES_DIAS dias atrás que tem entrega hoje: alguém está fazendo, hoje.
export const ROTA_DE_ANTES_DIAS = 2;
export function rotasDeAntes<R extends {id: string; dia: string}>(rotas: R[], agora = Date.now()): R[] {
  const hoje = hojeEmMaceio(agora), desde = hojeEmMaceio(agora - ROTA_DE_ANTES_DIAS * 864e5);
  return rotas.filter(r => r.dia < hoje && r.dia >= desde);
}
export function rotasDoDia<R extends {id: string; dia: string}>(rotas: R[], comEntregaHoje: ReadonlySet<string>, agora = Date.now()): R[] {
  const hoje = hojeEmMaceio(agora), deAntes = new Set(rotasDeAntes(rotas, agora).map(r => r.id));
  return rotas.filter(r => r.dia === hoje || (deAntes.has(r.id) && comEntregaHoje.has(r.id)));
}

export function situacaoDaRota(pacotes: number, entregues: number, ultima: string | null, agora: number): {situacao: Situacao; parada: number} {
  if (pacotes > 0 && entregues >= pacotes) return {situacao: 'terminou', parada: 0};
  if (!entregues || !ultima) return {situacao: 'não começou', parada: 0};
  const minutos = Math.floor((agora - Date.parse(ultima)) / 60000);
  return minutos >= PARADA_MIN ? {situacao: 'parada', parada: minutos} : {situacao: 'na rua', parada: 0};
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const primeiro = (nome: string) => semAcento(nome).split(/\s+/)[0] || '';

// 19/10: na conta do dono entrou a planilha de 19/09 do Pedro, e na do Luan a do Pedro de hoje; as
// duas sem nenhuma entrega. O nome do arquivo da Shopee traz o dia e o nome do motorista. Só a rota
// sem entrega: com entrega, alguém está fazendo. A conta de quem administra carrega planilha dos
// outros de propósito: lá, só o dia conta.
export function suspeitaDaRota(arquivo: string | null, dia: string, dono: string, motoristas: string[], doAdmin: boolean, entregues: number): Suspeita | null {
  if (!arquivo || entregues > 0) return null;
  const d = arquivo.match(/(\d{2})-(\d{2})-(\d{4})/);
  if (d && `${d[3]}-${d[2]}-${d[1]}` !== dia) return {tipo: 'outro dia', dia: `${d[1]}/${d[2]}/${d[3]}`};
  if (doAdmin) return null;
  const palavras = new Set(semAcento(arquivo).split(/[^a-z]+/));
  if (palavras.has(primeiro(dono))) return null;
  const nomes = [...new Set(motoristas.filter(n => primeiro(n) !== primeiro(dono) && primeiro(n).length > 2 && palavras.has(primeiro(n))))];
  if (!nomes.length) return null;
  // a palavra como está escrita no nome do motorista ("Luan"), uma vez cada
  const achadas = [...new Map(nomes.map(n => [primeiro(n), n.trim().split(/\s+/)[0]])).values()];
  return {tipo: 'outro motorista', palavras: achadas, nomes};
}

// "(1)19-10-2026 JEFFERSON….xlsx" é a mesma planilha baixada de novo
const nomeDaPlanilha = (arquivo: string) => semAcento(arquivo).replace(/\(\d+\)/g, '').replace(/\s+/g, ' ').trim();

// Endereço é a chave do lugar; sem chave (sem número, sem CEP nem bairro), o próprio texto, que
// conta como não verificado.
// Dono, 19/10: "minhas rotas só é pra ficar marcado quando eu marcar algum pino na rota (entreguei
// aqui), de resto é somente eu testando". A rota da conta de quem administra entra com uma marcação dele num
// endereço dela, feita depois de ela ser aberta, ou com uma entrega (11/12). Sem nenhuma das duas, entra desde
// que abre (12/12, dono, às 07h sem entrega: "minha conta continua sem aparecer no administrador"), menos a que
// fica sem entrega num dia em que outra rota dele já tem: a planilha que ele só abriu para olhar. A cópia da
// planilha de um motorista sai pela regra de baixo, a de todos. Nas 20 rotas da conta dele de 20/11 a 12/12, as
// 17 com entrega entram desde que abriram, e a cópia e as duas sem entrega ficam fora.
export function resumirDia(rotas: RotaDoDia[], pacotes: PacoteDoDia[], confirmadas: ReadonlySet<string>, opcoes: OpcoesDoDia = {}): Dia {
  const {agora = Date.now(), motoristas = [], marcasDoAdmin = [], comPosicao = new Set<string>()} = opcoes;
  const usada = (r: RotaDoDia) => {
    const chaves = new Set(pacotes.filter(p => p.rota_id === r.id).map(p => p.chave_lugar));
    return marcasDoAdmin.some(m => m.motorista_id === r.motorista_id && chaves.has(m.chave_lugar) && m.criado_em >= (r.criado_em || ''))
      || pacotes.some(p => p.rota_id === r.id && !!p.entregue_em);
  };
  const temOutraUsada = (r: RotaDoDia) => rotas.some(o => o.id !== r.id && o.doAdmin && o.motorista_id === r.motorista_id && usada(o));
  const deVerdade = (r: RotaDoDia) => usada(r) || !temOutraUsada(r);
  const todas = rotas.filter(r => !r.doAdmin || deVerdade(r)).map(r => {
    const ps = pacotes.filter(p => p.rota_id === r.id);
    const enderecos = new Set(ps.map(p => p.chave_lugar ?? 'texto:' + p.endereco.trim().toLowerCase()));
    const verificados = new Set(ps.map(p => p.chave_lugar).filter((k): k is string => !!k && confirmadas.has(k)));
    const entregues = ps.filter(p => p.entregue_em);
    const ultima = entregues.map(p => p.entregue_em!).sort().pop() ?? null;
    return {...r, pacotes: ps.length, entregues: entregues.length, enderecos: enderecos.size, verificados: verificados.size, ultima,
      ...situacaoDaRota(ps.length, entregues.length, ultima, agora)};
  });
  const hoje = hojeEmMaceio(agora);
  // Com o AT nas duas, ele decide: o "(1)" e o "(2)" que o celular põe no nome são quase sempre a segunda rota do
  // dia (Luan, 04/12, à tarde: outro AT, 56 pacotes, fora dos números como "repetida"), e a mesma lista pode
  // chegar com outro nome ("DOC-…-WA0010.xlsx" do WhatsApp). O nome fica para a rota sem AT.
  const mesmaPlanilha = (l: LinhaDoDia, o: LinhaDoDia) => o.id !== l.id && (l.at_id && o.at_id ? l.at_id === o.at_id
    : !!o.arquivo && !!l.arquivo && nomeDaPlanilha(o.arquivo) === nomeDaPlanilha(l.arquivo));
  // A que fica é a que tem entrega. Sem entrega nas duas, a do motorista antes da de quem administra, e depois a
  // primeira enviada. Dono, 19/12: abriu a própria planilha às 07:29 e passou para o Pedro, que abriu às 07:44, e o
  // painel mostrava a rota na conta dele. Medido no mesmo dia: dos 17 em que o admin abriu primeiro, o motorista
  // fez 11 e o admin 2. Com a primeira entrega, a que fica passa a ser a de quem entregou, de um jeito ou de outro.
  const antesDe = (o: LinhaDoDia, l: LinhaDoDia) => o.entregues > 0
    || (!o.entregues && (!!o.doAdmin === !!l.doAdmin ? (o.criado_em || '') < (l.criado_em || '') : !o.doAdmin));
  const repetida = (l: LinhaDoDia) => !l.entregues && todas.some(o => mesmaPlanilha(l, o) && antesDe(o, l));
  // a de outro motorista se procura pelo nome, que é o que a tela diz ter comparado
  const mesmoNome = (l: LinhaDoDia, o: LinhaDoDia) => o.id !== l.id && !!o.arquivo && !!l.arquivo && nomeDaPlanilha(o.arquivo) === nomeDaPlanilha(l.arquivo);
  const resumo = (o: LinhaDoDia): Parecida => ({motorista: o.motorista, criado_em: o.criado_em ?? null, entregues: o.entregues});
  const parecidaCom = (l: LinhaDoDia, s: Suspeita): Parecida | null | undefined => {
    // só com uma pessoa possível: com duas, procurar na conta de uma seria escolher por ele
    if (s.tipo === 'outro motorista') {
      if (s.nomes.length !== 1) return undefined;
      const o = todas.find(o => o.motorista === s.nomes[0] && mesmoNome(l, o));
      return o ? resumo(o) : null;
    }
    if (s.tipo === 'repetida') {
      const o = todas.filter(o => mesmaPlanilha(l, o)).sort((a, b) => b.entregues - a.entregues
        || Number(!!a.doAdmin) - Number(!!b.doAdmin) || (a.criado_em || '').localeCompare(b.criado_em || ''))[0];
      return o ? resumo(o) : null;
    }
    return undefined;
  };
  // Dono, 12/12: "já faz pra quando outros motoristas abrem pra olhar a rota. Luan olhou e aparece lá". A mesma
  // rota (o mesmo AT) aberta numa conta depois de outra, ou sem entrega quando a outra já tem, é alguém olhando: sai
  // do painel inteiro, de qualquer conta. Com entrega, alguém está fazendo, e fica. Pelo nome do arquivo só, sem AT,
  // continua para conferir: o "(1)" do celular é quase sempre outra rota (04/12).
  const soOlhando = (l: LinhaDoDia) => !l.entregues && !!l.at_id
    && todas.some(o => o.id !== l.id && o.at_id === l.at_id && antesDe(o, l));
  const paraConferir: ParaConferir[] = [];
  const linhas: LinhaDoDia[] = [];
  for (const l of todas) {
    if (soOlhando(l)) continue;
    const s = suspeitaDaRota(l.arquivo, hoje, l.motorista, motoristas, !!l.doAdmin, l.entregues) ?? (repetida(l) ? {tipo: 'repetida' as const} : null);
    if (!s) { linhas.push(l); continue; }
    const parecida = parecidaCom(l, s);
    paraConferir.push({...l, suspeita: s, ...(parecida !== undefined ? {parecida} : {}),
      pontos: pacotes.filter(p => p.rota_id === l.id && p.lat != null && p.lng != null)});
  }
  // o que precisa de olho primeiro: parada, na rua, não começou, terminou
  const ordem: Record<Situacao, number> = {'parada': 0, 'na rua': 1, 'não começou': 2, 'terminou': 3};
  linhas.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.motorista.localeCompare(b.motorista));
  const valem = new Set(linhas.map(l => l.id));
  const semLocal = new Map<string, SemLocal>();
  for (const p of pacotes) {
    if (!valem.has(p.rota_id) || p.entregue_em || p.lat != null) continue;
    // o pacote guarda o pino de quando a rota foi montada: marcada depois no celular, a nuvem já sabe
    if (p.chave_lugar && comPosicao.has(p.chave_lugar)) continue;
    const k = p.rota_id + '|' + (p.chave_lugar ?? p.endereco);
    const s = semLocal.get(k);
    if (s) s.pacotes++;
    else semLocal.set(k, {rota_id: p.rota_id, motorista: linhas.find(l => l.id === p.rota_id)!.motorista, endereco: p.endereco, bairro: p.bairro || '', chave: p.chave_lugar, pacotes: 1});
  }
  const soma = (f: (l: LinhaDoDia) => number) => linhas.reduce((n, l) => n + f(l), 0);
  return {
    linhas, paraConferir, semLocal: [...semLocal.values()],
    pontos: pacotes.filter(p => valem.has(p.rota_id) && p.lat != null && p.lng != null),
    pacotes: soma(l => l.pacotes), entregues: soma(l => l.entregues), enderecos: soma(l => l.enderecos),
    verificados: soma(l => l.verificados), naRua: new Set(linhas.filter(l => l.situacao === 'na rua').map(l => l.motorista)).size,
  };
}
