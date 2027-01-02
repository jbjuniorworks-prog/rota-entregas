import {haversine, LONGE_DA_ANCORA} from './geo';
import {CHAVES, type Guarda} from './guarda';
import {chaveDaParada, chavePorta, faltaNaChave} from './texto';
import type {Parada, Ponto} from './tipos';

export interface Lembrada {
  lat: number;
  lng: number;
  quando: number;
  // Rua e número, guardados junto para achar a porta quando a chave de hoje sai diferente da de
  // ontem. Falta nas marcações antigas, e aí só a chave exata vale — como era antes.
  porta?: string;
}

// gravável: vai junto da parada para o desfazer que vem depois de o app ser reaberto
export interface FotoDaMemoria {chave: string; valor?: Lembrada}

export function criarMemoria(g: Guarda, cidade: () => string, aoGuardar: (chave: string, lat: number, lng: number, daEntrega: boolean, longe: boolean) => void = () => {}) {
  const todas = () => g.ler<Record<string, Lembrada>>(CHAVES.memoria, {});
  const chave = (p: Parada) => chaveDaParada(p, cidade());
  return {
    quantas: () => Object.keys(todas()).length,
    esquecer: () => g.gravar(CHAVES.memoria, {}),
    // `daEntrega`: a porta vista no Entreguei, não marcada de propósito; `longe`: a 150 m ou mais do pino que ele seguia
    lembrar(p: Parada, agora = Date.now(), compartilhar = true, daEntrega = false, longe = false): boolean {
      const k = chave(p);
      if (!k || p.lat == null || p.lng == null) return false;
      // A porta emprestada de outro S/N (portaEmprestada.ts) é palpite: confirmar o pino nela, ou escolhê-la em
      // Conferir, não a ensina como a porta deste complemento. O GPS da entrega ensina, mesmo ali: é onde ele estava.
      if (!daEntrega && naEmprestada(p)) return false;
      const m = todas();
      m[k] = {lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6), quando: agora, porta: chavePorta(p.texto) || undefined};
      if (compartilhar) aoGuardar(k, m[k].lat, m[k].lng, daEntrega, longe);
      return g.gravar(CHAVES.memoria, m);
    },
    fotografar(p: Parada): FotoDaMemoria | null {
      const k = chave(p);
      return k ? {chave: k, valor: todas()[k]} : null;
    },
    restaurar(foto: FotoDaMemoria) {
      const m = todas();
      if (foto.valor) m[foto.chave] = foto.valor;
      else delete m[foto.chave];
      g.gravar(CHAVES.memoria, m);
    },
    // `perto` é o que a busca respondeu hoje para esta parada. Sem ele, só a chave exata vale.
    aplicar(p: Parada, perto?: Ponto): boolean {
      const m = todas(), k = chave(p);
      let r = k ? m[k] : undefined;
      // A chave de hoje pode não ser a de ontem para a mesma porta: o CEP some quando o cartão do
      // Meli está fechado, e o bairro vem da busca, que pode responder outro — inclusive da nossa
      // base de ruas, que escolhe o trecho mais perto do meio da rota do dia. Então, sem acerto
      // exato, procura pela rua e pelo número. Só vale se houver UMA só: duas marcações com a
      // mesma rua e número são portas diferentes em bairros diferentes, e aí não dá para escolher.
      if (!r && perto) {
        const porta = chavePorta(p.texto);
        const iguais = porta ? Object.values(m).filter(x => x.porta === porta) : [];
        // "uma só" não basta: com o banco ainda vazio, uma só é quase sempre verdade. A "Rua A 10"
        // de um conjunto casaria com a "Rua A 10" de outro e o pino iria para o outro lado da
        // cidade — e como `lembrado`, que o app trata como certo. Pior que um laranja. Então a
        // marcação tem de cair perto do que a busca respondeu hoje, pela mesma régua do piso de
        // sanidade: 3 km cobre 99,88% da distância entre a porta e o pino da rua no censo daqui.
        if (iguais.length === 1 && haversine(iguais[0], perto) <= LONGE_DA_ANCORA) r = iguais[0];
      }
      if (!r) return false;
      const dia = new Date(r.quando).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});
      Object.assign(p, {lat: r.lat, lng: r.lng, precisao: 'lembrado', fonte: 'memoria do aparelho',
        exibido: `Posição que você corrigiu em ${dia}`});
      return true;
    },
  };
}

export type Memoria = ReturnType<typeof criarMemoria>;

// No ponto da porta emprestada, ou a menos de 15 m dele (MESMA_PORTA, outraPorta.ts): o toque no próprio pino, no
// "Arrumar", cai a alguns metros da ponta. Mais longe que isso, ele mudou o lugar.
export const PERTO_DA_EMPRESTADA = 15;
export const naEmprestada = (p: Parada): boolean =>
  !!p.emprestada && p.lat != null && p.lng != null && haversine(p as Ponto, p.emprestada) < PERTO_DA_EMPRESTADA;

export const avisoGuardou = (guardou: boolean, p: Parada) =>
  guardou ? ' e guardado para as próximas rotas.'
    : naEmprestada(p) ? '. Ficou só nesta rota: é a porta de outro endereço sem número, e não vira a porta deste.'
    : `. ${faltaNaChave(p.texto)}, não deu para guardar para as próximas rotas.`;
