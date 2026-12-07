import {haversine} from './geo';
import {complementoDaParada} from './texto';

// O histórico de um endereço no Admin (dono, 07/12: "imagine o que você faz por trás para chegar nesses locais, só
// que agora com um visual para mim"). No 107 dos Náufragos (06/12), o que mostrou que a porta verificada era de
// outro cliente foi a entrega antiga naquela chave: o complemento dela era outro. O resumo da porta ("1 marcação e
// 1 entrega") não dizia isso. Aqui vem cada marca, cada entrega com o complemento da planilha, cada passagem e os
// comentários, com a distância até a porta que vale hoje.

interface Ponto { lat: number; lng: number }

export interface MarcaDoBanco extends Ponto {
  chave_lugar: string;
  motorista_id: string;
  criado_em: string;
  pendente?: boolean | null;
  disputa?: boolean | null;
}

export interface PassagemDoBanco extends Ponto {
  motorista_id: string;
  criado_em: string;
  precisao_m?: number | null;
  pendente?: boolean | null;
  recusada?: boolean | null;
}

export interface PacoteDoBanco {
  rota_id: string;
  endereco: string;
  bairro: string | null;
  entregue_em: string | null;
  lat: number | null;
  lng: number | null;
}

export interface DadosDoHistorico {
  chave: string;
  cidade: string;
  porta: Ponto | null;
  marcas: MarcaDoBanco[];
  passagens: PassagemDoBanco[];
  pacotes: PacoteDoBanco[];
  rotas: {id: string; motorista_id: string | null; dia: string}[];
  comentarios: {chave_lugar: string; texto: string; quando: string}[];
  nomes: Record<string, string>;
}

export interface LinhaDaMarca {
  quem: string;
  quando: string;
  metros: number | null;
  // a porta própria de um complemento, gravada como chave|complemento
  complemento: string;
  estado: string;
  ponto: Ponto;
}

export interface LinhaDaEntrega {
  dia: string;
  quem: string;
  complemento: string;
  pacotes: number;
  metros: number | null;
  ponto: Ponto | null;
}

export interface LinhaDaPassagem {
  quem: string;
  quando: string;
  metros: number | null;
  precisao: number | null;
  estado: string;
  ponto: Ponto;
}

export interface Historico {
  marcas: LinhaDaMarca[];
  entregas: LinhaDaEntrega[];
  passagens: LinhaDaPassagem[];
  comentarios: {complemento: string; texto: string; quando: string}[];
  // complementos diferentes nas entregas deste número: pode ser mais de um cliente na mesma chave
  complementos: string[];
}

const metros = (a: Ponto | null, b: Ponto | null) => a && b ? Math.round(haversine(a, b)) : null;
const doComplemento = (chave: string, k: string) => k.startsWith(chave + '|') ? k.slice(chave.length + 1) : '';

export function montarHistorico(d: DadosDoHistorico): Historico {
  const nome = (id: string | null | undefined) => (id && d.nomes[id]) || 'Conta apagada';
  const maisNovo = <T extends {quando: string}>(a: T, b: T) => b.quando.localeCompare(a.quando);
  const marcas = d.marcas.map(m => ({
    quem: nome(m.motorista_id), quando: m.criado_em, metros: metros(d.porta, m), complemento: doComplemento(d.chave, m.chave_lugar),
    estado: m.disputa ? 'em disputa' : m.pendente ? 'esperando decisão' : '', ponto: {lat: m.lat, lng: m.lng},
  })).sort(maisNovo);
  // Um pacote por linha no banco: os da mesma rota e do mesmo complemento são uma entrega só.
  const rota = new Map(d.rotas.map(r => [r.id, r]));
  const grupos = new Map<string, LinhaDaEntrega & {quando: string}>();
  for (const p of d.pacotes) {
    if (!p.entregue_em) continue;
    const complemento = complementoDaParada(p.endereco, p.bairro || undefined, d.cidade);
    const k = p.rota_id + '|' + complemento;
    const g = grupos.get(k);
    if (g) { g.pacotes++; continue; }
    const r = rota.get(p.rota_id);
    const ponto = p.lat != null && p.lng != null ? {lat: p.lat, lng: p.lng} : null;
    grupos.set(k, {dia: r?.dia || p.entregue_em.slice(0, 10), quando: p.entregue_em, quem: nome(r?.motorista_id), complemento, pacotes: 1, metros: metros(d.porta, ponto), ponto});
  }
  const entregas = [...grupos.values()].sort(maisNovo).map(({quando: _, ...e}) => e);
  const passagens = d.passagens.map(o => ({
    quem: nome(o.motorista_id), quando: o.criado_em, metros: metros(d.porta, o), precisao: o.precisao_m ?? null,
    estado: o.recusada ? 'recusada' : o.pendente ? 'esperando decisão' : '', ponto: {lat: o.lat, lng: o.lng},
  })).sort(maisNovo);
  const comentarios = d.comentarios.map(c => ({complemento: doComplemento(d.chave, c.chave_lugar), texto: c.texto, quando: c.quando})).sort(maisNovo);
  const complementos = [...new Set(entregas.map(e => e.complemento).filter(Boolean))];
  return {marcas, entregas, passagens, comentarios, complementos};
}
