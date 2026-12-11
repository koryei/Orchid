/**
 * Stateful local HTTP mock used by the chaos and OAuth race suites.
 *
 * Every incoming request is recorded and answered from a FIFO queue of
 * scenarios, so the server's behaviour changes per request (429 with
 * `Retry-After`, 502/503/504 outages, slow/hanging responses, malformed JSON,
 * empty 204). When the queue is empty the fallback scenario is used.
 */

/** One scripted response. */
export interface Scenario {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

/** One request captured by the mock. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly body: string;
  readonly headers: Headers;
}

const JSON_HEADERS: Record<string, string> = { "Content-Type": "application/json" };

/** Queue-driven HTTP mock backed by `Bun.serve` on an ephemeral port. */
export class StatefulMockServer {
  readonly requests: RecordedRequest[] = [];
  private readonly queue: Scenario[] = [];
  private fallback: Scenario = { status: 200, body: "{}" };
  private server: ReturnType<typeof Bun.serve> | null = null;

  /** Starts the server and returns its base URL. */
  async start(): Promise<string> {
    this.server = Bun.serve({
      port: 0,
      fetch: async (request: Request): Promise<Response> => {
        const body = await request.text();
        this.requests.push({
          method: request.method,
          url: request.url,
          body,
          headers: request.headers,
        });
        const scenario = this.queue.shift() ?? this.fallback;
        if (scenario.delayMs !== undefined && scenario.delayMs > 0) {
          await Bun.sleep(scenario.delayMs);
        }
        const nullBody = scenario.status === 204 || scenario.status === 304;
        return new Response(nullBody ? null : (scenario.body ?? ""), {
          status: scenario.status,
          headers: new Headers(scenario.headers ?? JSON_HEADERS),
        });
      },
    });
    return `http://127.0.0.1:${this.server.port}`;
  }

  /** Queues responses served in order before the fallback. */
  enqueue(...scenarios: Scenario[]): void {
    this.queue.push(...scenarios);
  }

  /** Response served once the queue is empty. */
  setFallback(scenario: Scenario): void {
    this.fallback = scenario;
  }

  /** Number of requests received so far. */
  get hits(): number {
    return this.requests.length;
  }

  /** Request recorded at `index`, if any. */
  at(index: number): RecordedRequest | undefined {
    return this.requests[index];
  }

  /** Stops the server and drops pending connections. */
  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (server !== null) {
      await server.stop(true);
    }
  }
}

/** JSON response scenario. */
export function jsonScenario(body: unknown, status = 200): Scenario {
  return { status, body: JSON.stringify(body) };
}
