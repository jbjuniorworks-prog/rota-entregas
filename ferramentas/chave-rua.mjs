const TIPOS = /^(rua|r|avenida|av|travessa|tv|trav|praca|pc|alameda|al|rodovia|rod|estrada|est|via|largo|beco|viela|passagem)\b\.?\s*/;
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'doutor', 'dr', 'professor', 'prof', 'presidente', 'pres', 'governador', 'gov', 'ministro', 'min', 'senador', 'sen', 'deputado', 'dep', 'coronel', 'cel', 'general', 'gen', 'padre', 'pe', 'sao', 'santa', 'santo']);

export const normal = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const ABREVIACOES = {poe: 'poeta', eng: 'engenheiro', des: 'desembargador', alm: 'almirante', mal: 'marechal', cap: 'capitao', ten: 'tenente', sgt: 'sargento', mons: 'monsenhor', pref: 'prefeito', jorn: 'jornalista', ver: 'vereador'};

// Mesma regra do app (logica/texto.ts): "Rua 25" e "Rua Vinte e Cinco" são a mesma rua, e a
// chave gravada no banco tem de bater com a que o celular calcula. O teste
// app/src/logica/texto.test.ts compara as duas implementações nome por nome.
const UNIDADES = {um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9};
const ATE_DEZENOVE = {dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16, dezessete: 17, dezassete: 17, dezoito: 18, dezenove: 19, dezanove: 19};
const DEZENAS = {vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90};

const CENTENAS = {cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900};

// Lê um número inteiro escrito por extenso a partir de `i` ("cento e vinte e cinco", "vinte
// cinco", "dez"), e diz quantas palavras ele ocupou. O "e" no meio é opcional porque nem sempre
// chega aqui: quem monta a chave da rua já tirou as palavras vazias antes.
function numeroEm(p, i) {
  let valor = 0, comeu = 0, achou = false;
  const depois = () => (comeu > 0 && p[i + comeu] === 'e' ? i + comeu + 1 : i + comeu);
  if (CENTENAS[p[i]] != null) { valor = CENTENAS[p[i]]; comeu = 1; achou = true; }
  let j = depois();
  if (DEZENAS[p[j]] != null) {
    valor += DEZENAS[p[j]]; comeu = j - i + 1; achou = true;
    j = depois();
    if (UNIDADES[p[j]] != null) { valor += UNIDADES[p[j]]; comeu = j - i + 1; }
  } else {
    const solto = ATE_DEZENOVE[p[j]] ?? UNIDADES[p[j]];
    if (solto != null) { valor += solto; comeu = j - i + 1; achou = true; }
  }
  return achou ? {valor, comeu} : null;
}

export function comNumeros(palavras) {
  const saida = [];
  for (let i = 0; i < palavras.length; i++) {
    const lido = numeroEm(palavras, i);
    if (!lido) { saida.push(palavras[i]); continue; }
    saida.push(String(lido.valor));
    i += lido.comeu - 1;
  }
  return saida;
}

export const chaveRua = nome => comNumeros(normal(nome).replace(TIPOS, '').replace(/[^a-z0-9 ]/g, ' ').split(' ')
  .map(w => ABREVIACOES[w] || w).filter(w => w && !VAZIAS.has(w))).join(' ');

const TIPO_VIA = {r: 'rua', rua: 'rua', av: 'avenida', avenida: 'avenida', tv: 'travessa', trav: 'travessa', travessa: 'travessa', al: 'alameda', alameda: 'alameda', pc: 'praca', praca: 'praca', rod: 'rodovia', rodovia: 'rodovia', est: 'estrada', estrada: 'estrada', viela: 'viela', beco: 'beco', largo: 'largo', passagem: 'passagem', conjunto: 'conjunto', loteamento: 'loteamento'};

export const tipoDaRua = nome => TIPO_VIA[normal(nome).replace(/[^a-z0-9 ]/g, ' ').split(' ')[0]] || '';

// Espelho de `ruaCompleta` do app (app/src/logica/texto.ts). A chave do lugar é calculada nos dois
// lugares, como a chave da rua: mudar um sem o outro faz a porta gravada aqui não ser achada lá.
// Há teste comparando as duas.
export const ruaCompleta = rua => {
  const w = normal(rua).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean);
  if (w.length && TIPO_VIA[w[0]]) w[0] = TIPO_VIA[w[0]];
  return w.join(' ');
};

// Espelho de `complementoUtilSn` do app (app/src/logica/texto.ts): o complemento que identifica a porta de um S/N
// com CEP (21/12). O teste app/src/logica/texto.test.ts compara as duas. Recebe o complemento escrito, com os
// pedaços separados por vírgula, sem o bairro e a cidade.
const VAZIAS_SN = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'no', 'na', 'nos', 'nas', 'em', 'e', 'ao', 'aos',
  'um', 'uma', 'pra', 'para', 'pro', 's', 'n', 'sn']);
const MESMA_PALAVRA_SN = {perto: 'proximo', prox: 'proximo', proxima: 'proximo', proximos: 'proximo'};
const SO_GENERICAS_SN = new Set(['casa', 'residencia', 'sem', 'complemento', 'nenhum', 'nao', 'tem', 'numero', 'fundos', 'terreo', 'frente', 'lado', 'proximo']);
const INSTRUCAO_SN = /\b(whats\w*|wpp|zap\w*|ligar|ligue|liga|ligacao|chamar|chame|chama|interfone|campainha|telefone|horario)\b/;
const SO_O_SN = /^(?:s\s*[/.]?\s*n[º°o]?|sem\s+n(?:[º°o]|[uú]m(?:ero)?|[uú]mera[cç][aã]o)?\.?)(?:\s+|$)/i;
export const complementoUtilSn = complemento => {
  const palavras = [];
  for (const s of String(complemento || '').split(',')) {
    const t = normal(s.trim().replace(SO_O_SN, ' ')).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t || INSTRUCAO_SN.test(t)) continue;
    for (const w of t.split(' ')) if (!VAZIAS_SN.has(w)) palavras.push(MESMA_PALAVRA_SN[w] || w);
  }
  return palavras.every(w => SO_GENERICAS_SN.has(w)) ? '' : palavras.join(' ').slice(0, 80);
};

// As duas formas de chave que o app usa para o mesmo lugar: pelo CEP, quando a linha tem CEP, e
// pela rua + bairro, quando não tem. Grava-se nas duas, porque a linha do Meli chega ora com CEP
// (cartão aberto) ora sem (cartão fechado).
// S/N com CEP leva o complemento (21/12): "CEP|sn" sozinho era uma porta para todo S/N do CEP, e não se grava mais.
export const chavesDoLugar = ({rua, numero, cep, bairro, cidade, complemento}) => {
  // "4.650" é a porta 4650, como no `decompor` do app
  const n = String(numero || '').trim().toLowerCase().replace(/^(\d{1,2})\.(\d{3})(?!\d)/, '$1$2');
  if (!n) return [];
  const saida = [];
  if (cep && !/000$/.test(cep)) saida.push(n === 'sn' ? `${cep}|sn|${complementoUtilSn(complemento) || '-'}` : cep + '|' + n);
  const r = ruaCompleta(rua), b = normal(bairro || '');
  if (r && b) saida.push(['r', r, n, b, normal(cidade)].join('|'));
  return saida;
};

// O Google escreve "Ver." onde o Meli escreve "Vereador", e a chave do lugar não normaliza
// abreviação (ela guarda o nome inteiro). Para a porta gravada aqui ser achada lá, grava-se a
// chave das duas grafias. Enquanto `ruaCompleta` não normalizar — o que exige re-chavear o que
// já está no banco —, é isto que segura.
const TITULOS = {ver: 'vereador', dep: 'deputado', dr: 'doutor', dra: 'doutora', pe: 'padre',
  prof: 'professor', profa: 'professora', gov: 'governador', cel: 'coronel', gen: 'general',
  eng: 'engenheiro', des: 'desembargador', alm: 'almirante', mal: 'marechal', cap: 'capitao',
  ten: 'tenente', sgt: 'sargento', mons: 'monsenhor', pref: 'prefeito', jorn: 'jornalista',
  sen: 'senador', min: 'ministro', pres: 'presidente', poe: 'poeta', sto: 'santo', sta: 'santa'};

export const grafiasDaRua = rua => {
  const base = ruaCompleta(rua);
  const aberto = base.split(' ').map(w => TITULOS[w] || w).join(' ');
  return aberto === base ? [base] : [base, aberto];
};
