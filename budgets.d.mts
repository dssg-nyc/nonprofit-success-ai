export interface Chunk {
  file: string;
  css?: string[];
  imports?: string[];
  dynamicImports?: string[];
}
export const FIRST_LOAD: string[];
export function firstLoad(manifest: Record<string, Chunk>, roots?: string[]): { js: string[]; css: string[] };
export function judge(measured: Record<string, number>, budgets: Record<string, number>): { ok: boolean; lines: string[] };
