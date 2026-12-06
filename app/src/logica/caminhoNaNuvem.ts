// O caminho gravado para a nuvem (dono, 05/12, supabase/037_caminhos.sql). Só os pontos com uma rota aberta: fora
// dela é a vida dele, não a entrega. Ficam guardados no celular até a nuvem receber, em blocos de até uma hora.

// [lat, lng, instante em ms, precisão em m]
export type PontoParaEnviar = [number, number, number, number];

// 360 pontos: uma hora andando, a um ponto a cada 10 s. A 037 aceita até 400.
export const BLOCO = 360;
// Guardado sem sinal por muito tempo: oito horas andando. Cheio, sai o mais antigo.
export const GUARDA_MAX = 3000;
// Mandar quando juntar isto (uns 5 minutos andando), ou quando o app sai da tela.
export const ENVIAR_COM = 30;

export function guardarPonto(fila: PontoParaEnviar[], p: PontoParaEnviar): PontoParaEnviar[] {
  return [...fila, p].slice(-GUARDA_MAX);
}

// O bloco de agora e o id dele. O id sai dos pontos: reenviado depois de uma falha de rede, é o mesmo, e a nuvem
// não guarda duas vezes.
export function proximoBloco(fila: PontoParaEnviar[]): {id: string; pontos: PontoParaEnviar[]} | null {
  if (!fila.length) return null;
  const pontos = fila.slice(0, BLOCO);
  const t0 = pontos[0][2], t1 = pontos[pontos.length - 1][2];
  return {id: `${t0.toString(36)}-${t1.toString(36)}-${pontos.length}`, pontos};
}

// Tira o bloco que a nuvem recebeu. A fila pode ter crescido (ou perdido os mais antigos) durante o envio: tira só
// se ela ainda começa por ele.
export function tirarBloco(fila: PontoParaEnviar[], enviado: PontoParaEnviar[]): PontoParaEnviar[] {
  const n = enviado.length;
  if (!n || fila.length < n || fila[0][2] !== enviado[0][2] || fila[n - 1][2] !== enviado[n - 1][2]) return fila;
  return fila.slice(n);
}
