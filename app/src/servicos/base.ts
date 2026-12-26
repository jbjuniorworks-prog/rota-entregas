import {haversine} from '../logica/geo';
import {medidor} from '../logica/telemetria';
import {chaveRua, normal, palavrasRua, pistasBatem, quaseIgual, semTipoDeArea, tipoDaRua} from '../logica/texto';
import type {TrechoDaBase} from '../logica/nomesNoMapa';
import type {Candidato, Ponto} from '../logica/tipos';
import {nuvem} from './nuvem';

interface Trecho {
  nome: string | null;
  tipo?: string | null;
  bairro?: string | null;
  conjunto?: string | null;
  cidade: string;
  lat: number;
  lng: number;
  linha: [number, number][];
}

export function pontoDoTrecho(t: Trecho, perto: Ponto | null): Ponto {
  if (!perto || !Array.isArray(t.linha) || !t.linha.length) return {lat: t.lat, lng: t.lng};
  let melhor = {lat: t.lat, lng: t.lng}, menor = Infinity;
  for (const [lat, lng] of t.linha) {
    const d = haversine(perto, {lat, lng});
    if (d < menor) { menor = d; melhor = {lat, lng}; }
  }
  return melhor;
}

const bate = (a: string, b: string) => !!a && !!b && (a === b || a.includes(b) || b.includes(a));

export function escolherTrecho(trechos: Trecho[], cidade: string, perto: Ponto | null, tipo = '', lugares: string[] = []): Trecho | null {
  if (!trechos.length) return null;
  const nome = normal(cidade.split(/[,\-\/]/)[0]);
  const daCidade = nome ? trechos.filter(t => normal(t.cidade) === nome) : [];
  const naCidade = daCidade.length ? daCidade : trechos;
  const doTipo = tipo ? naCidade.filter(t => !t.tipo || t.tipo === tipo) : [];
  const certos = doTipo.length ? doTipo : naCidade;
  const ditos = [...new Set(lugares.map(semTipoDeArea).filter(x => x.length > 2))];
  const doLugar = ditos.length
    ? certos.filter(t => ditos.some(d => bate(semTipoDeArea(t.conjunto || ''), d) || bate(semTipoDeArea(t.bairro || ''), d)))
    : [];
  const lista = doLugar.length ? doLugar : certos;
  if (!doLugar.length && ehGenerica(trechos) && certos.length > 1) return null;
  if (!perto) return lista[0];
  return lista.reduce((a, b) => haversine(perto, pontoDoTrecho(b, perto)) < haversine(perto, pontoDoTrecho(a, perto)) ? b : a);
}

export const ehGenerica = (trechos: Trecho[]): boolean =>
  trechos.some(t => palavrasRua(t.nome || '').join('').length <= 2);

export {quaseIgual};

export function cabeNoNome(pedido: string, achado: string): boolean {
  const pedidas = palavrasRua(pedido), tem = palavrasRua(achado);
  return pedidas.length > 0 && pedidas.every(w => tem.some(t => quaseIgual(w, t)));
}

const maiorPalavra = (rua: string) => palavrasRua(rua).sort((a, b) => b.length - a.length)[0] || '';

const RAIO_DO_LUGAR = 800;
const lugaresVistos = new Map<string, {ponto: Ponto; nome: string} | null>();
const ACENTOS: Record<string, string> = {a: '[aáàâã]', e: '[eéèê]', i: '[iíì]', o: '[oóòôõ]', u: '[uúù]', c: '[cç]'};

export const comAcento = (texto: string): string => texto.replace(/[aeiouc]/g, c => ACENTOS[c]);

export function centroEJunto(pontos: Ponto[]): {ponto: Ponto; junto: boolean} {
  const ponto = {
    lat: pontos.reduce((s, p) => s + p.lat, 0) / pontos.length,
    lng: pontos.reduce((s, p) => s + p.lng, 0) / pontos.length,
  };
  return {ponto, junto: pontos.every(p => haversine(ponto, p) <= RAIO_DO_LUGAR)};
}

async function lugarEnsinado(supa: NonNullable<typeof nuvem.cliente>, ditos: string[], daCidade: string): Promise<{ponto: Ponto; nome: string} | null> {
  const palavras = [...new Set(ditos.flatMap(d => d.split(' ')).filter(w => w.length >= 5))].slice(0, 50);
  if (!palavras.length) return null;
  try {
    const {data} = await medidor.medir('banco', () => supa.rpc('lugares_conhecidos', {palavras, cidade_: daCidade}));
    for (const dito of ditos) {
      const meu = dito.split(' ').filter(w => w.length >= 5);
      const achou = (data || []).find((x: {nome_chave: string; situacao: string}) =>
        x.situacao === 'confirmado' && pistasBatem(meu, x.nome_chave.split(' ')).length > 0);
      if (achou) return {ponto: {lat: achou.lat, lng: achou.lng}, nome: achou.nome};
    }
  } catch { /* a base não respondeu: segue sem o lugar conhecido */ }
  return null;
}

async function lugarNaBase(ditos: string[], cidade: string): Promise<{ponto: Ponto; nome: string} | null> {
  const supa = nuvem.cliente;
  const daCidade = normal(cidade.split(/[,\-\/]/)[0]);
  if (!supa || !daCidade) return null;
  const ensinado = await lugarEnsinado(supa, ditos, daCidade);
  if (ensinado) return ensinado;
  for (const dito of ditos) {
    const palavra = dito.split(' ').filter(w => w.length >= 5).sort((a, b) => b.length - a.length)[0];
    if (!palavra) continue;
    const memoria = daCidade + '|' + dito;
    if (!lugaresVistos.has(memoria)) {
      const ehBairro = await medidor.medir('banco', () => supa.from('ruas').select('bairro').filter('bairro', 'imatch', `^${comAcento(dito)}$`).limit(1));
      const r = ehBairro.data && ehBairro.data.length
        ? {data: []}
        : await medidor.medir('banco', () => supa.from('ruas').select('conjunto, lat, lng').filter('conjunto', 'imatch', comAcento(palavra)).ilike('cidade', daCidade).limit(200));
      const linhas = (r.data || []).filter((t: {conjunto: string | null}) => bate(semTipoDeArea(t.conjunto || ''), dito));
      const {ponto, junto} = linhas.length ? centroEJunto(linhas as Ponto[]) : {ponto: null, junto: false};
      lugaresVistos.set(memoria, ponto && junto ? {ponto, nome: (linhas[0] as {conjunto: string}).conjunto} : null);
    }
    const achado = lugaresVistos.get(memoria);
    if (achado) return achado;
  }
  return null;
}

export async function ruaNaBase(rua: string, cidade: string, perto: Ponto | null, lugares: string[] = []): Promise<Candidato | null> {
  const supa = nuvem.cliente;
  const chave = chaveRua(rua);
  if (!supa || !nuvem.sessao || !chave || !navigator.onLine) return null;
  try {
    const campos = 'nome, tipo, bairro, conjunto, cidade, lat, lng, linha';
    const pelaChave = () => supa.from('ruas').select(campos).or(`nome_chave.eq."${chave}",nome_chave2.eq."${chave}"`);
    const ditos = [...new Set(lugares.map(semTipoDeArea).filter(x => x.length > 2))];
    let data: any[] = [];
    if (ditos.length) {
      const filtros = ditos.flatMap(l => [`bairro.ilike.*${l}*`, `conjunto.ilike.*${l}*`]).join(',');
      const r = await medidor.medir('banco', () => pelaChave().or(filtros).limit(80));
      data = r.data || [];
    }
    if (!data.length) {
      const r = await medidor.medir('banco', () => pelaChave().limit(80));
      if (r.error) return null;
      data = r.data || [];
    }
    const peloNome = data.filter((t: any) => chaveRua(t.nome || '') === chave);
    if (!peloNome.length) {
      const palavra = maiorPalavra(rua);
      const daCidade = normal(cidade.split(/[,\-\/]/)[0]);
      const parecidas = palavra.length >= 4 && daCidade
        ? await medidor.medir('banco', () => supa.from('ruas').select(campos).ilike('nome_chave', `%${palavra}%`).ilike('cidade', daCidade).limit(80))
        : {data: []};
      const comONome = (parecidas.data || []).filter((t: any) => t.nome && cabeNoNome(rua, t.nome));
      if (comONome.length) data = comONome;
      if (!data.length) return null;
    } else data = peloNome;
    const lugar = await lugarNaBase(ditos, cidade);
    const alvo = lugar ? lugar.ponto : perto;
    const t = escolherTrecho(data as Trecho[], cidade, alvo, tipoDaRua(rua), lugares);
    if (!t) return null;
    const p = pontoDoTrecho(t, alvo);
    const outroNome = t.nome && chaveRua(t.nome) !== chave;
    const titulo = outroNome ? `${rua} (no mapa: ${t.nome})` : (t.nome || rua);
    const onde = [t.conjunto, t.bairro, t.cidade].filter(Boolean).join(' — ');
    const pelo = lugar ? `na frente do ${lugar.nome}, pela nossa base de ruas` : 'pela nossa base de ruas';
    return {...p, precisao: 'rua', rua: t.nome || rua, bairro: t.bairro || '', fonte: 'nossa base', exibido: `${titulo} — ${onde} (${pelo})`};
  } catch {
    return null;
  }
}

// Onde fica cada CEP, aprendido com os pinos que os motoristas arrumaram e com as entregas
// marcadas na porta. Um CEP é uma quadra: vale muito mais que o centro do bairro quando a rua
// não está em mapa nenhum. Vem de uma consulta só, no começo da rota, e fica em memória.
export interface AncoraDeCep {
  lat: number;
  lng: number;
  raio: number;
  marcas: number;
}

const ancorasDeCep = new Map<string, AncoraDeCep | null>();

// Os trechos da prefeitura com o nome das ruas do dia que o mapa mostra com outro nome, ou não
// desenha (023). Só da prefeitura: o nome dado pelas entregas não entra. Paginado: o PostgREST
// devolve 1000 linhas e cala.
export async function trechosNoMapa(chaves: string[]): Promise<TrechoDaBase[]> {
  const supa = nuvem.cliente;
  if (!supa || !chaves.length) return [];
  const out: TrechoDaBase[] = [];
  for (let i = 0; i < chaves.length; i += 50) {
    for (let de = 0; ; de += 1000) {
      const {data, error} = await supa.from('ruas').select('nome_chave, fonte, linha, no_mapa')
        .eq('fonte', 'prefeitura').in('nome_chave', chaves.slice(i, i + 50)).in('no_mapa', ['sem_nome', 'fora']).order('id').range(de, de + 999);
      if (error) throw new Error(error.message);
      out.push(...(data || []) as TrechoDaBase[]);
      if (!data || data.length < 1000) break;
    }
  }
  return [...out, ...await trechosDasEntregas(supa, chaves)];
}

// As ruas que nasceram das entregas (24/11, 033): o nome delas vai no traçado do próprio mapa onde
// ficam as portas, que a `npm run nomes-no-mapa` guarda em `linha_no_mapa`. Uma linha por rua e
// cidade, então 50 chaves não chegam às 1.000 linhas. Sem a 033 na nuvem, os nomes da prefeitura
// seguem como antes: só faltam estes.
async function trechosDasEntregas(supa: NonNullable<typeof nuvem.cliente>, chaves: string[]): Promise<TrechoDaBase[]> {
  const out: TrechoDaBase[] = [];
  for (let i = 0; i < chaves.length; i += 50) {
    const {data, error} = await supa.from('ruas').select('nome_chave, linha_no_mapa')
      .eq('fonte', 'entregas').in('nome_chave', chaves.slice(i, i + 50)).eq('no_mapa', 'sem_nome');
    if (error) return out;
    for (const r of (data || []) as {nome_chave: string; linha_no_mapa: unknown}[]) {
      if (!Array.isArray(r.linha_no_mapa)) continue;
      for (const linha of r.linha_no_mapa) out.push({nome_chave: r.nome_chave, fonte: 'entregas', linha, no_mapa: 'sem_nome'});
    }
  }
  return out;
}

export function esquecerAncorasDeCep() {
  ancorasDeCep.clear();
}

export async function carregarAncorasDeCep(ceps: string[]): Promise<number> {
  const supa = nuvem.cliente;
  const novos = [...new Set(ceps.filter(c => /^\d{8}$/.test(c) && !ancorasDeCep.has(c)))];
  if (!supa || !nuvem.sessao || !novos.length || !navigator.onLine) return 0;
  let achadas = 0;
  for (let i = 0; i < novos.length; i += 500) {
    const pedaco = novos.slice(i, i + 500);
    try {
      const {data, error} = await medidor.medir('banco', () => supa.rpc('ancoras_de_cep', {ceps: pedaco}));
      if (error) return achadas;
      for (const r of (data || []) as ({cep: string} & AncoraDeCep)[]) {
        ancorasDeCep.set(r.cep, {lat: r.lat, lng: r.lng, raio: r.raio, marcas: r.marcas});
        achadas++;
      }
      // o que voltou vazio também fica marcado, para não perguntar de novo no mesmo dia
      for (const c of pedaco) if (!ancorasDeCep.has(c)) ancorasDeCep.set(c, null);
    } catch {
      return achadas;
    }
  }
  return achadas;
}

export const ancoraDeCep = (cep: string | null | undefined): AncoraDeCep | null =>
  (cep && ancorasDeCep.get(cep)) || null;
