export interface Mensagem {
  conversa: string;
  grupo: boolean;
  titulo: string;
  remetente: string;
  texto: string;
  tempo: number;
  tipo: string;
}
export declare function lerNotificacoes(dump: string, ativas: string[]): Mensagem[];
export declare function registrosSuspeitos(dump: string, ativas: string[]): number;
export declare const FIM_DO_RELATO: string;
export declare function paraOClaude(mensagens: Mensagem[], hora: (tempo: number) => string): string[];
export declare function marcaMe(texto: string, marcas: string[]): boolean;
export declare function marcadas(mensagens: Mensagem[], marcas: string[]): (Mensagem & {id: string})[];
export declare function novas<T extends {id: string}>(guardadas: string[], lidas: T[]): T[];
