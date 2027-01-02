// Qual aparelho do USB é o celular de teste. Desde 31/12 há dois ligados no PC (o moto g54 e um tablet), e o adb sem
// -s recusa com "more than one device": o coletor do grupo parou de ler o WhatsApp, e o `npm run celular` pegava o
// primeiro da lista, que podia ser o tablet.
//
// Sem pedido, o celular de teste é o que tem o WhatsApp (o do grupo dos motoristas). Para outro, de propósito:
//   ANDROID_SERIAL=<número do adb devices> npm run celular
import {execFileSync} from 'node:child_process';

const adb = (...args) => execFileSync('adb', args, {encoding: 'utf8', timeout: 30000}).trim();

/** Os números dos aparelhos prontos (estado "device") num `adb devices`. */
export function prontos(saida) {
  return saida.split(/\r?\n/).slice(1).map(l => l.trim().split(/\s+/)).filter(([, estado]) => estado === 'device').map(([id]) => id);
}

/** O aparelho a usar: o pedido, o único, ou o único com WhatsApp. Na dúvida é erro: mexer no aparelho errado não avisa. */
export function escolher(ids, {pedido, comWhatsapp, visto = ''}) {
  if (pedido) {
    if (!ids.includes(pedido)) throw new Error(`ANDROID_SERIAL=${pedido} não está pronto no USB (prontos: ${ids.join(', ') || 'nenhum'}).`);
    return pedido;
  }
  if (!ids.length) {
    throw new Error(`Nenhum celular pronto.${visto ? ` Visto: ${visto} (desbloqueie e aceite a depuração USB).` : ' Confira o cabo e a depuração USB.'}`);
  }
  if (ids.length === 1) return ids[0];
  const comZap = ids.filter(comWhatsapp);
  if (comZap.length === 1) return comZap[0];
  throw new Error(`${ids.length} aparelhos no USB (${ids.join(', ')}) e ${comZap.length ? 'mais de um' : 'nenhum'} com WhatsApp: escolha com ANDROID_SERIAL=<número>.`);
}

// O WhatsApp não sai nem entra sozinho; perguntar ao aparelho a cada 20 s do coletor seria um segundo de adb à toa.
const temZap = new Map();

/** O número do celular de teste, para passar como `adb -s`. */
export function celularDeTeste() {
  let lista;
  try { lista = adb('devices'); } catch {
    throw new Error('adb não encontrado. Instale o platform-tools (scoop install adb) e rode de novo.');
  }
  const visto = lista.split(/\r?\n/).slice(1).filter(Boolean).join('; ');
  return escolher(prontos(lista), {
    pedido: process.env.ANDROID_SERIAL,
    visto,
    comWhatsapp: id => {
      if (!temZap.has(id)) temZap.set(id, /package:com\.whatsapp/.test(adb('-s', id, 'shell', 'pm', 'list', 'packages', 'com.whatsapp')));
      return temZap.get(id);
    },
  });
}
