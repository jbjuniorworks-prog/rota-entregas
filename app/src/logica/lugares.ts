import {haversine} from './geo';

// Os lugares de uma entrega de outro dia, para quem administra ir até lá ou mandar para alguém (dono,
// 30/11: "localização da Shopee e da nossa verificada, ou da entrega que precisa resolver"). A
// planilha não traz nome nem telefone do cliente: o que dá para mandar é o endereço e os pontos.

export type TipoDeLugar = 'verificada' | 'entrega' | 'shopee';
export interface Lugar {
  tipos: TipoDeLugar[];
  rotulo: string;
  lat: number;
  lng: number;
}

const NOMES: Record<TipoDeLugar, string> = {verificada: 'Porta verificada', entrega: 'Onde foi entregue', shopee: 'Ponto da Shopee'};
// mais perto que isso é o mesmo lugar: uma linha só, com os dois nomes
export const MESMO_LUGAR_M = 15;

export function lugaresDaEntrega(pontos: Partial<Record<TipoDeLugar, {lat: number; lng: number} | null | undefined>>): Lugar[] {
  const lugares: Lugar[] = [];
  for (const tipo of ['verificada', 'entrega', 'shopee'] as const) {
    const p = pontos[tipo];
    if (!p) continue;
    const junto = lugares.find(l => haversine(l, p) <= MESMO_LUGAR_M);
    if (junto) { junto.tipos.push(tipo); continue; }
    lugares.push({tipos: [tipo], rotulo: '', lat: p.lat, lng: p.lng});
  }
  for (const l of lugares) {
    const nomes = l.tipos.map((t, i) => i ? NOMES[t][0].toLowerCase() + NOMES[t].slice(1) : NOMES[t]);
    l.rotulo = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0];
  }
  return lugares;
}

export const linkDoPonto = (p: {lat: number; lng: number}) => `https://www.google.com/maps?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

export interface DadosDaMensagem {
  endereco: string;
  bairro?: string | null;
  cep?: string | null;
  codigo?: string | null;
  parada?: string | null;
  dia: string;
  motorista?: string | null;
  entregueEm?: string | null;
}

const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const hora = (t: string) => new Date(t).toLocaleString('pt-BR', {timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}).replace(',', ' às');

// A mensagem para o WhatsApp: o que se sabe da entrega e um link por lugar.
export function mensagemDaEntrega(x: DadosDaMensagem, lugares: Lugar[]): string {
  const linhas = [
    [x.endereco, x.bairro, x.cep ? `CEP ${x.cep}` : ''].filter(Boolean).join(', '),
    [x.codigo ? `Pacote ${x.codigo}` : '', x.parada ? `P${x.parada}` : '', `rota de ${diaCurto(x.dia)}${x.motorista ? ` (${x.motorista})` : ''}`].filter(Boolean).join(' · '),
    x.entregueEm ? `Entregue em ${hora(x.entregueEm)}` : 'Não marcada como entregue',
    ...lugares.map(l => `${l.rotulo}: ${linkDoPonto(l)}`),
  ];
  return linhas.join('\n');
}

export const linkDoWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;
