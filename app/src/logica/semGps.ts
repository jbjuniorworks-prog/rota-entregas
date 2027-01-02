// O porquê de o GPS não ter respondido, para o aviso "Não consegui o GPS: …". O texto do navegador vinha em
// inglês ("Timeout expired", celular de teste, 21/12), e o motorista na rua não tem como saber o que fazer.
export function motivoSemGps(erro: {code: number}): string {
  if (erro.code === 1) return 'permissão negada. Libere a localização para este site.';
  if (erro.code === 3) return 'o sinal demorou demais. Tente de novo, de preferência ao ar livre.';
  return 'o celular não achou onde você está. Confira se a localização está ligada.';
}
