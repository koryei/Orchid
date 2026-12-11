/**
 * Stateful chaos mock HTTP server, single-flight token provider and shared
 * helpers used by the chaos suites.
 *
 * The server is a real local `Bun.serve` instance: every scripted step is
 * consumed by exactly one request, so a test can describe a transient outage
 * (429 with `Retry-After`, 502/503/504, a hang, malformed JSON, an empty 204)
 * as an ordered list of responses and then assert on what the SDK actually did.
 */

/** One request as the chaos server saw it. */
export interface RecordedRequest {
  readonly operation: string;
  readonly target: string;
  readonly body: Record<string, unknown>;
  readonly headers: Headers;
}

/** A scripted response: either a ready `Response` or a function of the request. */
export type ChaosStep = Response | ((request: RecordedRequest) => Response | Promise<Response>);

/** Handle of a running chaos server. */
export interface ChaosServer {
  readonly baseUrl: string;
  script(operation: string, ...steps: ChaosStep[]): void;
  hits(operation: string): number;
  requests(operation: string): RecordedRequest[];
  reset(): void;
  stop(): void;
}

/** Resolves after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function decodeBody(raw: string): Record<string, unknown> {
  if (raw.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed !== null && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : { value: parsed };
  } catch {
    return { raw };
  }
}

/** Starts a stateful chaos mock on an ephemeral local port. */
export function startChaosServer(): ChaosServer {
  const queues = new Map<string, ChaosStep[]>();
  const hitCounts = new Map<string, number>();
  const recorded = new Map<string, RecordedRequest[]>();

  const httpServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const target = request.headers.get("x-amz-target") ?? "";
      const operation = target.slice(target.lastIndexOf(".") + 1);
      const body = decodeBody(await request.text());
      const entry: RecordedRequest = { operation, target, body, headers: request.headers };
      recorded.set(operation, [...(recorded.get(operation) ?? []), entry]);
      hitCounts.set(operation, (hitCounts.get(operation) ?? 0) + 1);
      const queue = queues.get(operation) ?? [];
      const step = queue.shift() ?? jsonResponse({ ok: true });
      return typeof step === "function" ? step(entry) : step;
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${String(httpServer.port)}`,
    script(operation: string, ...steps: ChaosStep[]): void {
      queues.set(operation, [...(queues.get(operation) ?? []), ...steps]);
    },
    hits(operation: string): number {
      return hitCounts.get(operation) ?? 0;
    },
    requests(operation: string): RecordedRequest[] {
      return recorded.get(operation) ?? [];
    },
    reset(): void {
      queues.clear();
      hitCounts.clear();
      recorded.clear();
    },
    stop(): void {
      httpServer.stop(true);
    },
  };
}

/**
 * Credential provider that refreshes at most once at a time: concurrent
 * callers share the in-flight refresh instead of starting their own.
 */
export class SingleFlightToken {
  private token: string;
  private expiresAt = 0;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;
  private failNextRefresh = false;

  constructor(initial: string) {
    this.token = initial;
  }

  /** Number of completed refreshes. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Forces the next `get` to refresh. */
  expire(): void {
    this.expiresAt = 0;
  }

  /** Makes the next refresh reject once. */
  failOnce(): void {
    this.failNextRefresh = true;
  }

  /** Returns a valid token, refreshing it when it has expired. */
  async get(): Promise<string> {
    if (this.expiresAt > Date.now()) {
      return this.token;
    }
    return this.refresh();
  }

  /** Starts or joins the single in-flight refresh. */
  refresh(): Promise<string> {
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.run();
    this.inflight = pending;
    return pending;
  }

  private async run(): Promise<string> {
    await delay(10);
    if (this.failNextRefresh) {
      this.failNextRefresh = false;
      this.inflight = null;
      throw new Error("refresh failed");
    }
    this.refreshCount += 1;
    this.token = `token-${this.refreshCount}`;
    this.expiresAt = Date.now() + 60_000;
    this.inflight = null;
    return this.token;
  }
}

/** Fetch wrapper that injects the provider's current token into every request. */
export function tokenFetch(provider: SingleFlightToken): typeof globalThis.fetch {
  const real = globalThis.fetch;
  const wrapper = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const token = await provider.get();
    const headers = new Headers(init?.headers);
    headers.set("x-session-token", token);
    return real(input, { ...init, headers });
  };
  return wrapper as typeof globalThis.fetch;
}
