/**
 * Stateful, scriptable local HTTP server shared by the chaos suites.
 *
 * Every incoming request is recorded, then answered by (in priority order) an
 * optional interceptor, the next scripted response, or the current fallback.
 * Because the queue is consumed per request, the server's behaviour changes
 * from one request to the next exactly like a flaky upstream API.
 */

/** One scripted HTTP response. */
export interface ScriptedResponse {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

/** One request observed by the server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Record<string, string>;
  readonly body: string | undefined;
}

type Interceptor = (request: RecordedRequest) => ScriptedResponse | undefined;

/** Scriptable local server with per-request behaviour. */
export class ChaosServer {
  readonly requests: RecordedRequest[] = [];
  baseUrl = "";
  private queue: ScriptedResponse[] = [];
  private fallback: ScriptedResponse = { status: 200, body: "{}" };
  private interceptor: Interceptor | undefined;
  private handle: ReturnType<typeof Bun.serve> | undefined;

  /** Boot the server on an ephemeral loopback port. */
  start(): void {
    this.handle = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (request) => {
        const method = request.method;
        const body = method === "GET" || method === "HEAD" ? undefined : await request.text();
        const headers: Record<string, string> = {};
        request.headers.forEach((value, key) => {
          headers[key.toLowerCase()] = value;
        });
        const recorded: RecordedRequest = { method, path: new URL(request.url).pathname, headers, body };
        this.requests.push(recorded);
        const scripted = this.interceptor?.(recorded) ?? this.queue.shift() ?? this.fallback;
        const delay = scripted.delayMs ?? 0;
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
        const payload = scripted.status === 204 || scripted.status === 304 ? null : scripted.body ?? "";
        return new Response(payload, { status: scripted.status, headers: scripted.headers ?? {} });
      },
    });
    this.baseUrl = `http://127.0.0.1:${this.handle.port}`;
  }

  /** Shut the server down, dropping any in-flight handler. */
  stop(): void {
    this.handle?.stop(true);
    this.handle = undefined;
  }

  /** Queue responses consumed one per request. */
  script(...responses: ScriptedResponse[]): void {
    this.queue.push(...responses);
  }

  /** Response used once the queue is empty. */
  setFallback(response: ScriptedResponse): void {
    this.fallback = response;
  }

  /** Inspect every request before the queue (used for token-dependent chaos). */
  setInterceptor(interceptor: Interceptor | undefined): void {
    this.interceptor = interceptor;
  }

  /** Forget recorded requests, queued scripts and the interceptor. */
  reset(): void {
    this.requests.length = 0;
    this.queue.length = 0;
    this.interceptor = undefined;
    this.fallback = { status: 200, body: "{}" };
  }
}

/** JSON response helper for scripts and fallbacks. */
export function jsonResponse(
  value: unknown,
  status = 200,
  headers: Record<string, string> = {}
): ScriptedResponse {
  return { status, body: JSON.stringify(value), headers: { "Content-Type": "application/json", ...headers } };
}
