export type CiprMiddleware = (
  req: {
    url?: string;
    method?: string;
    headers?: Record<string, string | string[] | undefined>;
    socket?: { remoteAddress?: string };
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

export function createCiprMiddleware(getEnvKey: () => string | undefined): CiprMiddleware;
export function runCiprRequest(params: {
  prompt: unknown;
  scope?: string;
  mode?: string;
  model?: string;
  context?: unknown;
  apiKey?: string;
}): Promise<{ status: number; body: Record<string, unknown> }>;
