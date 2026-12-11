/**
 * Stateful chaos mock HTTP server for the ExpressRoute SDK.
 *
 * Every incoming request consumes the next scripted {@link Scenario}, so a
 * test can model a real outage sequence that changes per request (429 with
 * `Retry-After`, 502/503/504, a hang, a truncated body, a reset connection,
 * malformed JSON, an empty 204, or an OAuth token endpoint) and then assert on
 * the exact number and shape of the requests the SDK dispatched.
 */

const encoder = new TextEncoder();

/** One scripted response, consumed in order by the mock server. */
export type Scenario =
  | { kind: "ok"; body: unknown; status?: number }
  | { kind: "status"; status: number; body?: unknown; headers?: Record<string, string> }
  | { kind: "malformed"; status?: number; text?: string }
  | { kind: "empty"; status: number }
  | { kind: "hang" }
  | { kind: "truncated" }
  | { kind: "reset" }
  | { kind: "oauth"; token: string; delayMs: number };

/** One request as observed by the mock server. */
export interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: string | null;
}

const DEFAULT_FALLBACK: Scenario = { kind: "ok", body: { value: [] } };

function jsonResponse(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A Bun.serve based mock whose behaviour is scripted per request. */
export class ChaosServer {
  private server: ReturnType<typeof Bun.serve> | null = null;
  private script: Scenario[] = [];
  private fallback: Scenario = DEFAULT_FALLBACK;
  private release: (() => void)[] = [];
  readonly requests: RecordedRequest[] = [];
  activeRefreshes = 0;
  maxActiveRefreshes = 0;
  refreshHits = 0;

  /** Origin of the running mock, for the SDK `baseUrl` option. */
  get baseUrl(): string {
    const server = this.server;
    if (server === null) {
      throw new Error("Chaos server is not running");
    }
    return `http://127.0.0.1:${server.port}`;
  }

  start(): void {
    if (this.server !== null) {
      return;
    }
    this.server = Bun.serve({ port: 0, fetch: (req) => this.handle(req) });
  }

  stop(): void {
    for (const release of this.release) {
      release();
    }
    this.release = [];
    const server = this.server;
    if (server !== null) {
      server.stop(true);
    }
    this.server = null;
  }

  /** Forget all recorded state between tests. */
  reset(): void {
    this.script = [];
    this.fallback = DEFAULT_FALLBACK;
    this.requests.length = 0;
    this.refreshHits = 0;
    this.activeRefreshes = 0;
    this.maxActiveRefreshes = 0;
  }

  /** Queue responses to serve in order, optionally replacing the fallback. */
  scriptScenarios(scenarios: readonly Scenario[], fallback?: Scenario): void {
    this.script = [...scenarios];
    if (fallback !== undefined) {
      this.fallback = fallback;
    }
  }

  /** How many recorded requests had a path ending with `suffix`. */
  hits(suffix: string): number {
    return this.requests.filter((request) => new URL(request.url).pathname.endsWith(suffix)).length;
  }

  private async handle(req: Request): Promise<Response> {
    const body = req.method === "GET" || req.method === "DELETE" ? null : await req.text();
    this.requests.push({
      url: req.url,
      method: req.method,
      headers: Object.fromEntries(req.headers.entries()),
      body,
    });
    const scenario = this.script.shift() ?? this.fallback;
    return this.respond(scenario);
  }

  private async respond(scenario: Scenario): Promise<Response> {
    switch (scenario.kind) {
      case "ok":
        return jsonResponse(scenario.body, scenario.status ?? 200, {});
      case "status":
        return jsonResponse(
          scenario.body ?? { message: `status ${scenario.status}` },
          scenario.status,
          scenario.headers ?? {}
        );
      case "malformed":
        return new Response(scenario.text ?? '{"value": [', {
          status: scenario.status ?? 200,
          headers: { "Content-Type": "application/json" },
        });
      case "empty":
        return new Response(null, { status: scenario.status });
      case "hang":
        return new Promise<Response>((resolve) => {
          this.release.push(() => resolve(new Response(null, { status: 504 })));
        });
      case "truncated":
        return new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode('{"value": ['));
              controller.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      case "reset":
        return new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.error(new Error("connection reset by peer"));
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      case "oauth": {
        this.refreshHits += 1;
        this.activeRefreshes += 1;
        this.maxActiveRefreshes = Math.max(this.maxActiveRefreshes, this.activeRefreshes);
        await new Promise((resolve) => setTimeout(resolve, scenario.delayMs));
        this.activeRefreshes -= 1;
        return jsonResponse({ access_token: scenario.token, token_type: "Bearer" }, 200, {});
      }
      default:
        return new Response(null, { status: 500 });
    }
  }
}
