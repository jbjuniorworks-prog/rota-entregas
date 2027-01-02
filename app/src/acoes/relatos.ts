import {ultimosErros} from '../logica/erros';
import {problemaDoRelato} from '../logica/relatos';
import {guarda, loja, status} from '../loja';
import {nuvem} from '../servicos/nuvem';
import {contar, e, enviarFila, fila, ui} from './base';
import {voltar} from './navegacao';

// O relato vai pela fila: sem sinal, espera; e espera também a migração 035, se ainda não rodou.
// O que o app junta sozinho ajuda a achar o problema: versão, tela, GPS (a margem, não a posição),
// rota, rede e os últimos erros do registro (logica/erros.ts), já limpos. Nada de endereço nem coordenada.
export function contextoDoRelato(): Record<string, unknown> {
  const R = e().rota, eu = ui.euAqui;
  return {
    versao: __VERSAO__.quando,
    tela: ui.telaAntesDoRelato || ui.tela,
    quando: new Date().toISOString(),
    online: navigator.onLine,
    tamanho: `${innerWidth}x${innerHeight}`,
    gps: eu ? {margem: Math.round(eu.precisao), idadeS: Math.round((Date.now() - eu.quando) / 1000), rumo: eu.rumo != null} : null,
    rota: R ? {paradas: e().paradas.length, entregues: e().paradas.filter(p => p.entregue).length, porRuas: R.porRuas, comLinha: R.areas.some(a => !!a.linha)} : null,
    seguindo: ui.seguindo,
    navegador: navigator.userAgent.slice(0, 160),
    erros: ultimosErros(guarda),
  };
}

export function mandarRelato(texto: string): boolean {
  const problema = problemaDoRelato(texto);
  if (problema) { status(problema, 5000); return false; }
  if (!nuvem.sessao) { status('Entre na conta para mandar o relato.', 5000); return false; }
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  fila.enfileirar({tipo: 'relato', id, texto: texto.trim(), contexto: contextoDoRelato()});
  contar('relato');
  enviarFila();
  status('Relato guardado. Vai assim que houver internet, e o dono vê no Admin.', 6000);
  voltar();
  loja.mudou(false);
  return true;
}
