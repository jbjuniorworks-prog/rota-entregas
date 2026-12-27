import {haversine} from './geo';
import {CHAVE_SN, ehChaveAntigaSn} from './texto';

// A porta antiga de um S/N vale para o endereço que a entregou (Luan, 27/12). Até 21/12 a porta de um S/N com CEP
// era "CEP|sn", uma para todo S/N do CEP; desde então é "CEP|sn|<complemento>" (texto.ts, chaveLugar), e a antiga só
// estima, em laranja (portaEmprestada.ts). Mas a passagem guarda o endereço escrito da entrega: quando ele dá a chave
// nova, aquela porta é a dele, não "a de outro S/N do CEP". Medido em 27/12: os 6 pacotes que abriram com a porta
// emprestada desde 21/12 tinham, na chave antiga, a entrega do mesmo endereço escrito, a menos de 30 m do pino.
//
// O que vai para a chave nova, como cópia (a antiga fica, e continua estimando para os outros S/N do CEP):
// - a passagem cujo endereço dá uma chave nova;
// - a marca do mesmo motorista, no mesmo dia e no mesmo ponto de uma passagem que vai: as duas são o mesmo "Entreguei
//   aqui". Marca sem passagem par (o Arrumar, a de quem administra) não diz de que endereço é, e fica;
// - o comentário do mesmo motorista, no mesmo dia de uma passagem dele que vai, quando as dele daquele dia vão para
//   uma chave só.
// Não vai nada para uma chave nova cujas passagens caíram em lugares diferentes (a porta é dúvida, não cópia), nem
// para uma que já tem porta: o que já está lá é mais novo.

export const MESMA_MARCA_M = 5;
// o `perto` do banco (000_rodar_tudo.sql): é o raio que conta duas marcas como a mesma porta
export const PERTO_M = 30;

export interface PassagemAntiga {id: number; chave_lugar: string; motorista_id: string; dia: string; lat: number; lng: number; endereco: string | null; recusada?: boolean | null}
export interface MarcaAntiga {id: number; chave_lugar: string; motorista_id: string; criado_em: string; lat: number; lng: number}
export interface ComentarioAntigo {id: number; chave_lugar: string; motorista_id: string; criado_em: string}

export interface PlanoSn {
  passagens: {id: number; nova: string}[];
  marcas: {id: number; nova: string}[];
  comentarios: {id: number; nova: string}[];
  ficam: Record<string, number>;
}

export const diaEmMaceio = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});

export function planoDasSnAntigas(
  passagens: PassagemAntiga[], marcas: MarcaAntiga[], comentarios: ComentarioAntigo[],
  chaveNova: (p: PassagemAntiga) => string | null, comPorta: ReadonlySet<string>,
): PlanoSn {
  const ficam: Record<string, number> = {};
  const fica = (motivo: string) => { ficam[motivo] = (ficam[motivo] || 0) + 1; };
  const candidatas: {p: PassagemAntiga; nova: string}[] = [];
  for (const p of passagens) {
    if (!ehChaveAntigaSn(p.chave_lugar)) continue;
    if (p.recusada) { fica('passagem recusada'); continue; }
    const nova = p.endereco ? chaveNova(p) : null;
    if (!nova || !CHAVE_SN.test(nova)) { fica(p.endereco ? 'o endereço não dá chave nova' : 'passagem sem endereço'); continue; }
    candidatas.push({p, nova});
  }
  const porNova = new Map<string, PassagemAntiga[]>();
  for (const c of candidatas) porNova.set(c.nova, [...(porNova.get(c.nova) || []), c.p]);
  const vao = candidatas.filter(({nova}) => {
    if (comPorta.has(nova)) { fica('a chave nova já tem porta'); return false; }
    const todas = porNova.get(nova)!;
    if (todas.some(a => todas.some(b => haversine(a, b) > PERTO_M))) { fica('passagens do mesmo endereço em lugares diferentes'); return false; }
    return true;
  });

  const marcasVao: PlanoSn['marcas'] = [];
  for (const m of marcas) {
    if (!ehChaveAntigaSn(m.chave_lugar)) continue;
    const d = diaEmMaceio(m.criado_em);
    const par = vao.find(({p}) => p.chave_lugar === m.chave_lugar && p.motorista_id === m.motorista_id && p.dia === d && haversine(p, m) <= MESMA_MARCA_M);
    if (par) marcasVao.push({id: m.id, nova: par.nova});
    else fica('marca sem a passagem da mesma entrega');
  }

  const comentariosVao: PlanoSn['comentarios'] = [];
  for (const c of comentarios) {
    if (!ehChaveAntigaSn(c.chave_lugar)) continue;
    const d = diaEmMaceio(c.criado_em);
    const novas = new Set(vao.filter(({p}) => p.chave_lugar === c.chave_lugar && p.motorista_id === c.motorista_id && p.dia === d).map(x => x.nova));
    if (novas.size === 1) comentariosVao.push({id: c.id, nova: [...novas][0]});
    else fica(novas.size ? 'comentário de um dia com entregas de endereços diferentes' : 'comentário sem entrega do mesmo motorista no dia');
  }
  return {passagens: vao.map(({p, nova}) => ({id: p.id, nova})), marcas: marcasVao, comentarios: comentariosVao, ficam};
}
