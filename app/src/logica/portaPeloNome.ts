import type {PosicaoCompartilhada} from './compartilhadas';
import {haversine, LONGE_DA_PORTA, MESMO_LUGAR} from './geo';
import {naEmprestada} from './memoria';
import {pontoDaPlanilha} from './portaEmprestada';
import {complementoDaParada, palavrasDoNome} from './texto';
import type {Candidato, Parada} from './tipos';

// Dono, na rua, 23/12, na Rua do Cemitério, 50, "Rosa de saron": o pino da Shopee caiu a 523 m da Mercearia Rosa de
// Saron, que o Pedro tinha entregado e marcado no dia anterior, escrita sem número. A chave com número ("CEP|50") e a
// do S/N ("CEP|sn|mercearia rosa saron") nunca se encontram. Medido no banco em 23/12, nas entregas cuja chave não
// tinha porta ainda: o número com o mesmo nome de um S/N do CEP foi entregue a até 50 m da porta do S/N 5 vezes em 6
// (a outra, "próximo à mercearia", a 80 m). Número com o nome de outro número errou demais (213 certas, 172 a mais
// de 150 m: casas diferentes do mesmo condomínio), e S/N com o nome de um número também (13 e 6): esses não entram.
// Mas nos 6 o ponto da Shopee já estava certo (de 0 a 19 m da entrega), e a porta do S/N ficava a 6 a 86 m dele: levar o
// pino para ela teria piorado 4 dos 6, pouco. O nome decide quando a Shopee discorda dele: a mais de 150 m (MESMO_LUGAR)
// da porta do mesmo nome, como os 523 m da Rua do Cemitério. Mais perto, o ponto da planilha fica, que é o do número.
// O pino vai para a porta do S/N como estimado (laranja, o da porta emprestada), e o ponto da planilha fica em
// Conferir. O Entreguei aqui ensina a porta deste número; o toque no pino, não (memoria.ts, naEmprestada).

// O nome bate quando as palavras de um estão todas no outro, e o menor tem uma palavra de 5 letras ou mais.
export function nomesBatem(a: string[], b: string[]): boolean {
  const [menor, maior] = a.length <= b.length ? [a, b] : [b, a];
  return menor.length > 0 && menor.some(w => w.length >= 5) && menor.every(w => maior.includes(w));
}

const ESCOLHA_DELE = new Set(['manual', 'lembrado', 'confirmado', 'estimado']);
const FIRMES = new Set(['confirmado', 'estimado']);
const metros = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m)} m`;

// O CEP e o número da chave da parada: só "CEP|número", com o CEP de 8 dígitos. Sem CEP o "mesmo lugar" seria a cidade.
function cepENumeroDaChave(k: string | null): {cep: string; numero: string} | null {
  const [cep, numero] = (k || '').split('|');
  return /^\d{8}$/.test(cep || '') && numero && numero !== 'sn' ? {cep, numero} : null;
}

// Os CEPs a perguntar à nuvem: as abertas com número, sem porta própria, e um complemento com nome.
export function cepsParaONome(paradas: Parada[], comPorta: Set<string>, chaveDe: (p: Parada) => string | null, cidade: string): string[] {
  const ceps = new Set<string>();
  for (const p of paradas) {
    if (p.entregue || p.soHoje || ESCOLHA_DELE.has(p.precisao)) continue;
    const k = chaveDe(p), c = cepENumeroDaChave(k);
    if (!c || comPorta.has(k!) || !palavrasDoNome(complementoDaParada(p.texto, p.bairro, cidade)).length) continue;
    ceps.add(c.cep);
  }
  return [...ceps];
}

// `portasSn`: as portas das chaves "CEP|sn|complemento" dos CEPs perguntados (045). `comPorta`: as chaves que a nuvem
// respondeu com porta própria. Devolve quantas foram para a porta pelo nome.
export function aplicarPeloNome(paradas: Parada[], portasSn: PosicaoCompartilhada[], comPorta: Set<string>,
  chaveDe: (p: Parada) => string | null, cidade: string): number {
  let n = 0;
  for (const p of paradas) {
    if (p.entregue || p.soHoje || !p.emprestada?.nome) continue;
    // a porta própria chegou, ou ele escolheu outro ponto: a do nome sai de cena (a não ser que ele esteja em cima dela)
    const k = chaveDe(p);
    if ((k && comPorta.has(k)) || (ESCOLHA_DELE.has(p.precisao) && !naEmprestada(p))) {
      delete p.emprestada;
      p.candidatos = p.candidatos.filter(c => c.fonte !== 'porta emprestada');
    }
  }
  for (const p of paradas) {
    if (p.entregue || p.soHoje || ESCOLHA_DELE.has(p.precisao)) continue;
    const k = chaveDe(p), c = cepENumeroDaChave(k);
    if (!c || comPorta.has(k!)) continue;
    const dele = palavrasDoNome(complementoDaParada(p.texto, p.bairro, cidade));
    if (!dele.length) continue;
    const achadas = portasSn.filter(r => FIRMES.has(r.situacao) && r.chave_lugar.startsWith(c.cep + '|sn|')
      && nomesBatem(dele, palavrasDoNome(r.chave_lugar.split('|').slice(2).join(' '))));
    // dois S/N do CEP com o mesmo nome: escolher um seria chute
    if (new Set(achadas.map(r => r.chave_lugar)).size !== 1) continue;
    const g = achadas[0], nome = g.chave_lugar.split('|').slice(2).join(' ');
    const planilha = pontoDaPlanilha(p);
    const distancia = planilha ? Math.round(haversine(planilha, g)) : null;
    // mais longe que isto do ponto da planilha, o mesmo CEP já não diz que é o mesmo lugar (o CEP geral de uma cidade)
    if (distancia != null && distancia > LONGE_DA_PORTA) continue;
    // a Shopee concorda com o nome: o ponto dela é o do número, e fica
    if (distancia != null && distancia <= MESMO_LUGAR) continue;
    const outras = p.candidatos.filter(x => x.fonte !== 'porta emprestada' && x.fonte !== 'planilha');
    const daPlanilha: Candidato[] = planilha ? [{...planilha, exibido: 'O ponto que veio na planilha', precisao: 'planilha', fonte: 'planilha'}] : [];
    const exibido = `Estimado pelo nome: a porta de "${nome}", sem número neste CEP${distancia != null ? `, a ${metros(distancia)} do ponto da planilha` : ''}`;
    Object.assign(p, {lat: g.lat, lng: g.lng, precisao: 'emprestada', fonte: 'porta emprestada', exibido,
      emprestada: {lat: g.lat, lng: g.lng, distancia, nome}});
    p.candidatos = [...daPlanilha, {lat: g.lat, lng: g.lng, exibido, precisao: 'emprestada', fonte: 'porta emprestada'}, ...outras];
    delete p.sugestao;
    n++;
  }
  return n;
}
