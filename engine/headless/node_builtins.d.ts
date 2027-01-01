declare module "node:fs" {
  export function existsSync(p: string): boolean;
  export function readFileSync(p: string, encoding: "utf8"): string;
  export function writeFileSync(p: string, data: string, encoding?: "utf8"): void;
  export function mkdirSync(p: string, options?: { recursive?: boolean }): string | undefined;
  const fs: {
    existsSync: typeof existsSync;
    readFileSync: typeof readFileSync;
    writeFileSync: typeof writeFileSync;
    mkdirSync: typeof mkdirSync;
  };
  export default fs;
}
declare module "node:path" {
  export const sep: string;
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
  export function dirname(p: string): string;
  export function relative(from: string, to: string): string;
  const path: {
    sep: typeof sep;
    resolve: typeof resolve;
    join: typeof join;
    dirname: typeof dirname;
    relative: typeof relative;
  };
  export default path;
}
declare module "node:readline" {
  export interface Interface {
    on(event: "line", listener: (line: string) => void): this;
    on(event: "close", listener: () => void): this;
    close(): void;
  }
  export function createInterface(options: {
    input: unknown;
    crlfDelay?: number;
  }): Interface;
  const readline: { createInterface: typeof createInterface };
  export default readline;
}
declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
declare module "node:process" {
  export const env: Record<string, string | undefined>;
  export const stdin: unknown;
  export const stdout: { write(chunk: string): boolean };
  export const stderr: { write(chunk: string): boolean };
  export function exit(code?: number): never;
  const proc: {
    env: typeof env;
    stdin: typeof stdin;
    stdout: typeof stdout;
    stderr: typeof stderr;
    exit: typeof exit;
  };
  export default proc;
}
