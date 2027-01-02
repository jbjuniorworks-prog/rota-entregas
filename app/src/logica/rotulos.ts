import type {Precisao} from './tipos';

export const ROTULO: Record<Precisao, string> = {
  exato: 'Número encontrado',
  planilha: 'Posição da planilha',
  lembrado: 'Corrigida por você antes',
  confirmado: 'Endereço verificado',
  estimado: 'Estimado por quem administra — confira na porta',
  emprestada: 'Estimado pela porta de outro S/N do CEP — confira na porta',
  longe: 'Longe das outras entregas — confira o pino',
  bairro: 'Posição pelo bairro — confira no local',
  aproximada: 'Posição aproximada da planilha — confira o pino',
  numero: 'Número não bate com a posição — confira',
  censo: 'Porta do censo do IBGE — confira na porta',
  vizinha: 'Na porta da vizinha de mesmo número — confira na porta',
  bom: 'Prédio encontrado',
  rua: 'Rua certa, número aproximado — confira na porta',
  ruim: 'Impreciso — confira o pino',
  nao: 'Não encontrado',
  manual: 'Ajustado por você',
  pendente: 'Ainda não buscado',
};

export const COR_PRECISAO: Record<Precisao, string> = {
  exato: '#16a34a', planilha: '#16a34a', lembrado: '#7c3aed', confirmado: '#0d9488', estimado: '#ea580c', emprestada: '#ea580c', longe: '#dc2626', bairro: '#dc2626', aproximada: '#dc2626', numero: '#dc2626', censo: '#ea580c', vizinha: '#ea580c',
  bom: '#16a34a', rua: '#ea580c', ruim: '#dc2626', nao: '#dc2626', manual: '#7c3aed', pendente: '#6b7280',
};

export const RANK: Record<Precisao, number> = {
  exato: 0, planilha: 0, lembrado: 0, confirmado: 0, estimado: 2, emprestada: 2, manual: 0, bom: 1, rua: 2, bairro: 3, aproximada: 3, numero: 3, censo: 2, vizinha: 2, longe: 3, ruim: 3.5, nao: 4, pendente: 5,
};

export const DUVIDA: ReadonlySet<Precisao> = new Set<Precisao>(['ruim', 'nao', 'longe', 'bairro', 'aproximada', 'numero']);
// laranja: o lugar mais provável, ainda sem ninguém ter entregado ali
export const QUASE: ReadonlySet<Precisao> = new Set<Precisao>(['rua', 'censo', 'vizinha', 'estimado', 'emprestada']);
export const NO_NUMERO: readonly Precisao[] = ['exato', 'bom', 'manual', 'planilha', 'lembrado', 'confirmado'];
export const DA_PLANILHA: ReadonlySet<Precisao> = new Set<Precisao>(['planilha', 'aproximada', 'numero']);

export const CORES: readonly [nome: string, cor: string, emoji: string][] = [
  ['Verde', '#16a34a', '🟢'], ['Amarelo', '#ca8a04', '🟡'], ['Roxo', '#9333ea', '🟣'],
  ['Azul', '#2563eb', '🔵'], ['Laranja', '#ea580c', '🟠'], ['Rosa', '#db2777', '🩷'],
];
