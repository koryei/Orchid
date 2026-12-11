/**
 * Shared test harness: a stateful in-process KMS mock plus a single-flight
 * OAuth credential refresher.
 *
 * The mock answers the real SDK wire shape (AWS JSON 1.1: every operation is a
 * POST whose action is named by the `X-Amz-Target` header) and its behaviour is
 * scripted per request, so chaos suites can drive 429/5xx/timeout/malformed
 * responses without any network access.
 */

/** One request as observed by the mock. */
export interface RecordedCall {
  url: string;
  method: string;
  target: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null;
  at: number;
}

/** Scripted mock behaviour; return a Response or throw to simulate a failure. */
export type Responder = (call: RecordedCall) => Response | Promise<Response>;

/** Running mock instance. */
export interface MockServer {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
  hits: (target: string) => number;
}

/** Creates a mock fetch that records every call and defers to `responder`. */
export function startMock(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const target = headers.get("X-Amz-Target") ?? "";
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      target,
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? null,
      at: Date.now(),
    };
    calls.push(call);
    return responder(call);
  };
  return {
    fetch: impl as typeof globalThis.fetch,
    calls,
    hits: (target: string) => calls.filter((call) => call.target === target).length,
  };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Raw text response helper. */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Empty 204 response helper. */
export function empty(): Response {
  return new Response(null, { status: 204 });
}

/** Error response in the AWS `__type` shape. */
export function awsError(
  type: string,
  message: string,
  status = 400,
  headers: Record<string, string> = {}
): Response {
  return json({ __type: type, message }, status, headers);
}

/**
 * A promise that never settles on its own. When a signal is supplied it
 * rejects as soon as that signal aborts, mirroring real `fetch` semantics.
 */
export function hang(signal?: AbortSignal | null): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (signal === undefined || signal === null) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

/** Resolves after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Captures the thrown value of a promise-returning call. */
export async function caught(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to reject");
}

/** Error message of an unknown thrown value. */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Minimal token issuer used to model an OAuth refresh endpoint. */
export interface TokenIssuer {
  /** Number of refresh requests actually served. */
  readonly served: number;
  /** Current access token. */
  readonly token: string;
  /** Fetches a token; concurrent callers share one in-flight request. */
  getToken(): Promise<string>;
  /** Invalidates the cached token. */
  invalidate(): void;
}

/**
 * Single-flight token refresher: concurrent callers never start a second
 * refresh while one is in flight, and a caller that joins an in-flight refresh
 * always observes the token produced by it (never a stale earlier value).
 */
export function createTokenIssuer(
  options: {
    ttlMs?: number;
    failFirst?: number;
    latencyMs?: number;
    now?: () => number;
  } = {}
): TokenIssuer {
  const ttlMs = options.ttlMs ?? 10_000;
  const latencyMs = options.latencyMs ?? 1;
  const now = options.now ?? (() => Date.now());
  let served = 0;
  let generation = 0;
  let token = "";
  let expiresAt = 0;
  let inflight: Promise<string> | null = null;
  let failuresLeft = options.failFirst ?? 0;

  const refresh = async (): Promise<string> => {
    if (latencyMs > 0) {
      await delay(latencyMs);
    }
    served += 1;
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      throw new Error("token endpoint unavailable");
    }
    generation += 1;
    token = `token-${generation}`;
    expiresAt = now() + ttlMs;
    return token;
  };

  return {
    get served(): number {
      return served;
    },
    get token(): string {
      return token;
    },
    getToken(): Promise<string> {
      if (token.length > 0 && now() < expiresAt) {
        return Promise.resolve(token);
      }
      if (inflight === null) {
        const pending = refresh().finally(() => {
          inflight = null;
        });
        inflight = pending;
      }
      return inflight;
    },
    invalidate(): void {
      expiresAt = 0;
    },
  };
}
