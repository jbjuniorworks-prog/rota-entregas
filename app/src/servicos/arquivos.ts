import {textoSemSelo} from '../logica/ocr';
import {ehArquivoZip, itensDaPlanilha, linhaDoCabecalho, pareceNomeDePlanilha, type ItemPlanilha} from '../logica/planilha';
import {comPlanoDaGaiola, ehPlanoDaGaiola, type ArquivoLido, type NumerosDoPlano} from '../logica/planoDaGaiola';
import {ehComanda, enderecosDaLista, extrairEnderecos, juntarLeituras, juntarQuadros, lerComanda, pareceComanda} from '../logica/texto';
import {escolherQuadros} from '../logica/video';

type Arquivo = Blob & {name?: string};
type Aviso = (msg: string) => void;

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/';
// O leitor de texto roda dentro do app, ao lado da sessão de quem entrou. Com a versão solta
// ("@5"), uma 5.x nova, publicada por quem tomasse a conta do autor, entraria sem ninguém ver. Com
// a versão fixa e o resumo do arquivo, o navegador recusa qualquer arquivo que não seja este.
// Trocar de versão é trocar os dois: openssl dgst -sha384 -binary tesseract.min.js | openssl base64 -A
const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const TESSERACT_SRI = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';

// O sw.js guarda o leitor na primeira leitura com sinal, e é isso que deixa ler a gravação sem
// sinal na rua. Quando o endereço acima muda, o guardado é o do endereço antigo, e o celular que já
// lia sem sinal deixaria de ler até ler de novo com sinal. Baixar já, enquanto há sinal, devolve
// isso: as outras peças do leitor (o motor e o português) continuam nos mesmos endereços.
export function guardarLeitor() {
  if (!navigator.onLine || !navigator.serviceWorker?.controller) return;
  fetch(TESSERACT, {integrity: TESSERACT_SRI, mode: 'cors'}).catch(() => {});
}

export async function ehPlanilha(f: Arquivo): Promise<boolean> {
  const pelo = pareceNomeDePlanilha(f.name || '', f.type || '');
  if (pelo !== null) return pelo;
  return ehArquivoZip(new Uint8Array(await f.slice(0, 4).arrayBuffer()));
}

export async function separarPlanilhas(files: Arquivo[]) {
  const planilhas: Arquivo[] = [], outros: Arquivo[] = [];
  for (const f of files) (await ehPlanilha(f) ? planilhas : outros).push(f);
  return {planilhas, outros};
}

// A primeira aba, linha por linha: a planilha da rota e o romaneio do galpão.
export async function linhasDaPlanilha(f: Arquivo): Promise<unknown[][]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), {type: 'array'});
  return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], {header: 1, defval: '', raw: true});
}

// Com o plano da gaiola escolhido junto, os números de parada podem vir dele (planoDaGaiola.ts).
export async function lerPlanilhas(files: Arquivo[]): Promise<ItemPlanilha[] & {doPlano: NumerosDoPlano | null}> {
  const lidos: ArquivoLido[] = [];
  for (const f of files) {
    const linhas = await linhasDaPlanilha(f);
    const itens = itensDaPlanilha(linhas, f.name || 'planilha');
    lidos.push({itens, plano: ehPlanoDaGaiola(linhas[linhaDoCabecalho(linhas)])});
  }
  const {itens, doPlano} = comPlanoDaGaiola(lidos);
  return Object.assign(itens, {doPlano});
}

function carregarScript(src: string, integridade: string, erro: string): Promise<void> {
  return new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = src;
    s.integrity = integridade;
    s.crossOrigin = 'anonymous';
    s.onload = () => ok();
    s.onerror = () => falha(new Error(erro));
    document.head.appendChild(s);
  });
}

export const ehVideo = (f: Arquivo) => (f.type || '').startsWith('video/') || /\.(mp4|webm|3gp|mkv|mov)$/i.test(f.name || '');

const PERFIL_LARGURA = 32, PERFIL_ALTURA = 240;

export async function quadrosDoVideo(f: Blob, aviso: Aviso, cada: (q: Blob, i: number, total: number) => Promise<void>): Promise<{rapido: boolean}> {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  const url = URL.createObjectURL(f);
  try {
    v.src = url;
    await new Promise((ok, falha) => {
      v.onloadeddata = ok;
      v.onerror = () => falha(new Error('este celular não abre esse formato de vídeo. Tente gravar de novo ou mande prints'));
    });
    const ir = (t: number) => new Promise<void>(ok => { v.onseeked = () => ok(); v.currentTime = t; });
    const dur = Number.isFinite(v.duration) ? v.duration : 120;
    const pequeno = document.createElement('canvas');
    pequeno.width = PERFIL_LARGURA; pequeno.height = PERFIL_ALTURA;
    const cp = pequeno.getContext('2d', {willReadFrequently: true})!;
    const topo = Math.round(PERFIL_ALTURA * 0.1), base = Math.round(PERFIL_ALTURA * 0.86);
    const tempos: number[] = [], perfis: Float32Array[] = [];
    for (let t = 0; t < dur; t += 0.25) {
      await ir(t);
      if (v.currentTime + 0.01 < t && tempos.length) break;
      cp.drawImage(v, 0, 0, PERFIL_LARGURA, PERFIL_ALTURA);
      const d = cp.getImageData(0, topo, PERFIL_LARGURA, base - topo).data;
      const perfil = new Float32Array(base - topo);
      for (let y = 0; y < perfil.length; y++) {
        let soma = 0;
        for (let x = 2; x < PERFIL_LARGURA - 6; x++) {
          const k = (y * PERFIL_LARGURA + x) * 4;
          soma += 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
        }
        perfil[y] = soma / (PERFIL_LARGURA - 8);
      }
      tempos.push(t); perfis.push(perfil);
      aviso(`Olhando o vídeo… ${Math.min(99, Math.round(t / dur * 100))}%`);
    }
    const {indices, rapido} = escolherQuadros(perfis, 0.5);
    const grande = document.createElement('canvas');
    grande.width = v.videoWidth; grande.height = v.videoHeight;
    const cg = grande.getContext('2d')!;
    for (const [n, i] of indices.entries()) {
      await ir(tempos[i]);
      cg.drawImage(v, 0, 0);
      const quadro = await new Promise<Blob>((ok, falha) => grande.toBlob(b => b ? ok(b) : falha(new Error('quadro vazio')), 'image/png'));
      await cada(quadro, n + 1, indices.length);
    }
    grande.width = grande.height = 0;
    pequeno.width = pequeno.height = 0;
    return {rapido};
  } finally {
    v.src = '';
    v.load();
    URL.revokeObjectURL(url);
  }
}

function textoDaPagina(itens: any[]): string {
  const porLinha = new Map<number, {x: number; s: string}[]>();
  for (const it of itens) {
    if (!it.str || !it.str.trim()) continue;
    const y = Math.round(it.transform[5] / 4);
    if (!porLinha.has(y)) porLinha.set(y, []);
    porLinha.get(y)!.push({x: it.transform[4], s: it.str});
  }
  return [...porLinha.entries()].sort((a, b) => b[0] - a[0])
    .map(([, its]) => its.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim())
    .join('\n');
}

async function paginaComoImagem(pagina: any): Promise<Blob> {
  const viewport = pagina.getViewport({scale: 2});
  const cv = document.createElement('canvas');
  cv.width = viewport.width; cv.height = viewport.height;
  const cx = cv.getContext('2d')!;
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
  await pagina.render({canvasContext: cx, viewport}).promise;
  return new Promise(r => cv.toBlob(b => r(b!), 'image/png'));
}

async function lerPdf(file: Arquivo, aviso: Aviso) {
  const w = window as any;
  if (!w.pdfjsLib) {
    const mod = await import(/* @vite-ignore */ PDFJS + 'pdf.min.mjs');
    mod.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    w.pdfjsLib = mod;
  }
  const doc = await w.pdfjsLib.getDocument({data: new Uint8Array(await file.arrayBuffer())}).promise;
  const linhas: string[] = [], imagens: Blob[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    aviso(`Lendo o PDF… página ${n} de ${doc.numPages}`);
    const pagina = await doc.getPage(n);
    const texto = textoDaPagina((await pagina.getTextContent()).items);
    if (texto.replace(/\s/g, '').length > 20) linhas.push(...extrairEnderecos(texto));
    else imagens.push(await paginaComoImagem(pagina));
  }
  return {linhas, imagens};
}

async function prepararImagem(file: Blob, alvoLargura = 1700, contraste = true): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const escala = Math.min(3, Math.max(1, alvoLargura / bmp.width));
    const w = Math.round(bmp.width * escala), h = Math.round(bmp.height * escala);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', {willReadFrequently: true})!;
    cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
    cx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const img = cx.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = contraste ? (g <= 105 ? 0 : g >= 195 ? 255 : (g - 105) * 255 / 90) : g;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    cx.putImageData(img, 0, 0);
    const saida = await new Promise<Blob>(r => cv.toBlob(b => r(b || file), 'image/png'));
    cv.width = cv.height = 0;
    return saida;
  } catch {
    return file;
  }
}

interface Imagem {
  blob: Blob;
  doVideo: boolean;
}

async function abrirLeitor() {
  const w = window as any;
  if (!w.Tesseract) await carregarScript(TESSERACT, TESSERACT_SRI, 'sem internet para o leitor');
  return w.Tesseract.createWorker('por');
}

type Corretor = (linhas: string[]) => string[];

async function lerUma(worker: any, {blob, doVideo}: Imagem, aviso: Aviso, rotulo: string, corrigir: Corretor, daComanda: string[]): Promise<string[]> {
  aviso(`Lendo os endereços…${rotulo}`);
  // O leitor joga um erro solto na página quando recebe algo que não é imagem. Barrar aqui é
  // mais honesto: o arquivo é que não abre, e isso vira um aviso em vez de sujeira no console.
  try {
    (await createImageBitmap(blob)).close();
  } catch {
    throw new Error('este arquivo não abre como imagem');
  }
  const tratada = await prepararImagem(blob, doVideo ? 1000 : 1700);
  const tentativas = doVideo
    ? [{imagem: tratada, psm: '4'}, {imagem: blob, psm: '3'}]
    : [{imagem: tratada, psm: '4'}, {imagem: await prepararImagem(blob, 1700, false), psm: '6'}, {imagem: blob, psm: '3'}];
  // Cada leitura principal à parte: duas linhas da mesma porta que a mesma leitura viu são duas
  // paradas. O nome torto é corrigido em cada leitura, antes de juntar: "Capitão José Voc" e
  // "Capitão José Vachoo" (o mesmo cartão, em duas leituras de um print de 11/10) só se reconhecem
  // depois da correção, e a junção do quadro e a dos quadros têm de comparar o mesmo texto.
  const leituras: string[][] = [], apoio: string[] = [], textos: string[] = [];
  for (const t of tentativas) {
    await worker.setParameters({tessedit_pageseg_mode: t.psm, preserve_interword_spaces: '1'});
    // com a posição de cada letra, para tirar o selo de "verificado" grudado no número
    const {data} = await worker.recognize(t.imagem, {}, {text: true, blocks: true});
    const texto = textoSemSelo(data);
    textos.push(texto);
    if (t.imagem === blob) apoio.push(...corrigir(extrairEnderecos(texto)));
    else leituras.push(corrigir(extrairEnderecos(texto)));
  }
  const juntas = juntarLeituras(leituras, apoio);
  // A comanda é uma entrega: o que as passadas leram diferente não vira outra parada, e a porta que
  // elas não confirmam vai para ele conferir em vez de entrar (19/10). Com uma marca só de comanda e
  // nada no molde dela, é print de outra coisa, e segue o caminho de sempre.
  const forte = ehComanda(textos);
  if (!textos.some(t => enderecosDaLista(t).length) && (forte || (juntas.length <= 1 && textos.some(pareceComanda)))) {
    const r = lerComanda(textos, corrigir);
    if (forte || r.achou) {
      daComanda.push(...r.avisos);
      return r.linhas;
    }
  }
  return juntas;
}

// `corrigir` passa em cada leitura antes de juntar: o nome da rua lido torto, trocado pelo do censo.
export async function lerArquivos(files: Arquivo[], aviso: Aviso, corrigir: Corretor = x => x): Promise<string[] & {avisos: string[]; daComanda: string[]}> {
  const imagens: Imagem[] = [], grupos: string[][] = [], avisos: string[] = [];
  // o que a comanda pede para ele conferir: é o resultado da leitura, não uma falha dela
  const daComanda: string[] = [];
  const videos: Arquivo[] = [];
  // Texto de PDF e de .txt não é cartão: linha repetida ali é a mesma entrega escrita duas vezes, e
  // se junta antes, como no colar. Só a leitura de imagem conta cartões iguais (decisão de 15/10).
  for (const f of files) {
    if ((f.type || '').includes('pdf') || /\.pdf$/i.test(f.name || '')) {
      const r = await lerPdf(f, aviso);
      grupos.push(juntarLeituras(corrigir(r.linhas)));
      imagens.push(...r.imagens.map(blob => ({blob, doVideo: false})));
    } else if ((f.type || '').startsWith('text/') || /\.txt$/i.test(f.name || '')) {
      grupos.push(juntarLeituras(corrigir(extrairEnderecos(await f.text()))));
    } else if (ehVideo(f)) {
      videos.push(f);
    } else imagens.push({blob: f, doVideo: false});
  }
  if (imagens.length || videos.length) {
    let worker = await abrirLeitor(), lidas = 0, falhas = 0;
    const descansar = async () => {
      if (++lidas % 8) return;
      // o novo primeiro: se abrir falhar, seguimos com o que já estava funcionando em vez de
      // ficar com um leitor morto e perder todo o resto da gravação
      try {
        const novo = await abrirLeitor();
        await worker.terminate();
        worker = novo;
      } catch { /* o leitor novo não abriu: fica o de antes */ }
    };
    // Uma parte ruim não pode levar embora as que já foram lidas: numa gravação com trinta
    // quadros, um tropeço de sinal custava a rota inteira.
    const ler = async (img: Imagem, rotulo: string) => {
      try { grupos.push(await lerUma(worker, img, aviso, rotulo, corrigir, daComanda)); } catch { falhas++; }
      await descansar();
    };
    try {
      for (let i = 0; i < imagens.length; i++) {
        await ler(imagens[i], imagens.length > 1 ? ` (${i + 1} de ${imagens.length})` : '');
      }
      for (const f of videos) {
        try {
          const {rapido} = await quadrosDoVideo(f, aviso, (quadro, n, total) =>
            ler({blob: quadro, doVideo: true}, ` (parte ${n} de ${total})`));
          if (rapido) avisos.push('Parte do vídeo rolou rápido demais: confira se faltou alguma parada.');
        } catch (err) {
          avisos.push(`Um vídeo não deu para abrir (${(err as Error).message}).`);
        }
      }
    } finally {
      await worker.terminate().catch(() => {});
    }
    if (falhas) avisos.push(falhas === lidas
      ? `Nenhuma das ${falhas} parte(s) deu para ler. Se estava sem sinal, tente de novo com internet.`
      : `${falhas} parte(s) não deram para ler: confira se faltou alguma parada.`);
  }
  return Object.assign(juntarQuadros(grupos), {avisos, daComanda});
}
