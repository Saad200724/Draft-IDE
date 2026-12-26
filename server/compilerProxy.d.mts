export type CompilerMiddleware = (
  req: {
    url?: string;
    method?: string;
    body?: unknown;
    on: (event: string, listener: (...args: unknown[]) => void) => void;
    destroy: () => void;
  },
  res: {
    statusCode: number;
    setHeader: (name: string, value: string) => void;
    end: (chunk?: string) => void;
  },
  next?: () => void
) => Promise<void>;

export function createCompilerMiddleware(): CompilerMiddleware;
export function compileAndRun(params: {
  kind: string;
  code: string;
  filename?: string;
  stdin?: string;
}): Promise<{ status: number; body: Record<string, unknown> }>;
