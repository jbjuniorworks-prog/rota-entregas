// Relato de dúvida ou problema, mandado pelo motorista (dono, 30/11). O banco (035) recusa o que
// parece telefone e passa de 1000 letras; o app avisa antes, com a mesma regra.
export const TAMANHO_DO_RELATO = 1000;
const TELEFONE = /([0-9][ .()-]*){8,}/;

export function problemaDoRelato(texto: string): string | null {
  const t = texto.trim();
  if (!t) return 'Escreva o que aconteceu ou a dúvida.';
  if (t.length > TAMANHO_DO_RELATO) return `Até ${TAMANHO_DO_RELATO} letras.`;
  if (TELEFONE.test(t)) return 'Parece telefone: o relato é sobre o app; não escreva o número de ninguém.';
  return null;
}

export interface RelatoDaNuvem {
  id: number;
  texto: string;
  contexto: Record<string, unknown>;
  quando: string;
  motorista: string;
  resolvido: boolean;
}
