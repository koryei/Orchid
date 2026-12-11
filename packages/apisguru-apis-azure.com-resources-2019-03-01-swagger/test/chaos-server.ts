/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * A test programs a queue of {@link ChaosStep} values; every incoming request
 * consumes the next step while the last step repeats forever. That makes flaky
 * upstream behaviour (429 with Retry-After, 502/503/504 outages, hangs,
 * malformed JSON, empty 204) fully deterministic and observable.
 */

/** One scripted response. */
export interface ChaosStep {
  readonly status: number;
  readonly headers?: Record<string, string>;
  readonly body?: string;
  /** Delay the response by this many milliseconds (a hanging upstream). */
  readonly hangMs?: number;
}

/** A request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly authorization: string | null;
  readonly body: string | null;
  readonly apiVersion: string | null;
}

const JSON_HEADERS: Record<string, string> = { "Content-Type": "application/json" };

/** Read a recorded request, failing loudly instead of returning undefined. */
export function requestAt(requests: readonly RecordedRequest[], index: number): RecordedRequest {
  const found = requests[index];
  if (found === undefined) {
    throw new Error(`no recorded request at index ${index} (have ${requests.length})`);
  }
  return found;
}

/** JSON step helper. */
export function jsonStep(body: unknown, status = 200, headers: Record<string, string> = {}): ChaosStep {
  return { status, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) };
}

export class ChaosMockServer {
  private server: ReturnType<typeof Bun.serve> | null = null;
  private readonly steps: ChaosStep[] = [];
  private readonly log: RecordedRequest[] = [];

  start(): this {
    this.server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (request: Request) => this.handle(request),
    });
    return this;
  }

  get url(): string {
    if (this.server === null) {
      throw new Error("chaos mock server is not running");
    }
    return `http://127.0.0.1:${this.server.port}`;
  }

  get requests(): readonly RecordedRequest[] {
    return this.log;
  }

  program(...steps: ChaosStep[]): this {
    this.steps.push(...steps);
    return this;
  }

  reset(): this {
    this.steps.length = 0;
    this.log.length = 0;
    return this;
  }

  stop(): void {
    if (this.server !== null) {
      this.server.stop(true);
      this.server = null;
    }
  }

  private async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const rawBody = request.body === null ? null : await new Response(request.body).text();
    this.log.push({
      method: request.method,
      url: request.url,
      authorization: request.headers.get("authorization"),
      body: rawBody,
      apiVersion: url.searchParams.get("api-version"),
    });
    const step: ChaosStep | undefined = this.steps.length > 1 ? this.steps.shift() : this.steps[0];
    if (step === undefined) {
      return new Response(JSON.stringify({ value: [] }), { status: 200, headers: JSON_HEADERS });
    }
    if (step.hangMs !== undefined) {
      await Bun.sleep(step.hangMs);
    }
    const headers = step.headers ?? JSON_HEADERS;
    if (step.status === 204) {
      return new Response(null, { status: 204, headers });
    }
    return new Response(step.body ?? "", { status: step.status, headers });
  }
}
