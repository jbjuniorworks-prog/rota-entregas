// Pedir a localização ao cliente pelo WhatsApp, nas entregas sem porta verificada (dono, 30/11: "nos
// endereços que não estão verificados, mandar mensagem no zap deles"). A planilha não traz telefone: o
// motorista copia o número do app da Shopee. Luan, 30/11: "tem uns números diferentes, 55 79 e 55 55 79, que
// às vezes o WhatsApp não identifica", e era preciso corrigir na mão. Aqui o número vira o formato do
// WhatsApp (55 + DDD + número). Ele não é guardado nem vai para a nuvem: só monta o link, na hora.
export const DDD_PADRAO = '79';

export function numeroParaWhatsApp(texto: string | null | undefined, ddd = DDD_PADRAO): string | null {
  let d = (texto || '').replace(/\D/g, '');
  // o 55 repetido, e o 0 do interurbano
  while (d.startsWith('5555')) d = d.slice(2);
  if (d.startsWith('0')) d = d.replace(/^0+/, '');
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
  // sem DDD: o da região
  if (d.length === 8 || d.length === 9) d = ddd + d;
  if (d.length !== 10 && d.length !== 11) return null;
  const local = d.slice(2);
  // celular escrito sem o 9 da frente (começa com 6 a 9 e tem 8 dígitos)
  const numero = local.length === 8 && /^[6-9]/.test(local) ? '9' + local : local;
  if (!/^[1-9]{2}$/.test(d.slice(0, 2))) return null;
  return '55' + d.slice(0, 2) + numero;
}

export function mensagemPedirLocalizacao(endereco: string): string {
  const curto = endereco.split(',').slice(0, 2).join(',').trim();
  return `Olá! Sou o entregador do seu pacote da Shopee${curto ? ` (${curto})` : ''}. Pode me mandar a sua localização por aqui? Obrigado!`;
}

export const linkDoWhatsAppPara = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
