import { ExternalApiError } from '../../domain/errors';

export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

export interface HttpJsonOptions {
  /** Tempo máximo por tentativa (ADR-005: 5 s). */
  readonly timeoutMs?: number;
  /** Tentativas extras após a primeira (ADR-005: 1 retry com backoff curto). */
  readonly retries?: number;
  readonly backoffMs?: number;
  readonly userAgent?: string;
  readonly fetchImpl?: FetchLike;
  readonly sleep?: (ms: number) => Promise<void>;
}

export const APP_USER_AGENT = 'AutoescolaDesktop/0.2 (projeto-academico)';

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GET JSON com timeout, retry e `User-Agent` (padrão técnico comum do ADR-005).
 * Status 4xx não é repetido (erro do chamador); 5xx/rede/timeout são repetidos.
 * Todo erro vira `ExternalApiError` com mensagem em pt-BR.
 */
export async function getJson(
  url: string,
  serviceName: string,
  options: HttpJsonOptions = {},
): Promise<unknown> {
  const timeoutMs = options.timeoutMs ?? 5000;
  const retries = options.retries ?? 1;
  const backoffMs = options.backoffMs ?? 300;
  const sleep = options.sleep ?? defaultSleep;
  const doFetch: FetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await doFetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': options.userAgent ?? APP_USER_AGENT },
      });
      if (response.ok) {
        return await response.json();
      }
      if (response.status >= 400 && response.status < 500) {
        throw new ExternalApiError(`${serviceName} recusou a consulta (HTTP ${response.status}).`, {
          service: serviceName,
          status: response.status,
        });
      }
      lastError = new ExternalApiError(`${serviceName} indisponível (HTTP ${response.status}).`, {
        service: serviceName,
        status: response.status,
      });
    } catch (error) {
      if (
        error instanceof ExternalApiError &&
        (error.details?.status as number | undefined) !== undefined
      ) {
        const status = error.details?.status as number;
        if (status >= 400 && status < 500) throw error;
      }
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await sleep(backoffMs * (attempt + 1));
  }

  if (lastError instanceof ExternalApiError) throw lastError;
  const aborted = lastError instanceof Error && lastError.name === 'AbortError';
  throw new ExternalApiError(
    aborted ? `${serviceName} não respondeu a tempo.` : `Sem conexão: ${serviceName} indisponível.`,
    { service: serviceName },
  );
}

/** Cache em memória com TTL por chave (ADR-005). */
export class TtlCache<T> {
  private readonly entries = new Map<string, { value: T; expiresAt: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T): void {
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
  }
}
