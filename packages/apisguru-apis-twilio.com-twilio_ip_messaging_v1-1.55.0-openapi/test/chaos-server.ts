/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 * Every request consumes the next scripted plan, so a test can describe an
 * exact sequence such as "429 with Retry-After, then 503, then 200".
 */

export interface Plan {
  status: number;
  body?: unknown;
  raw?: string;
  headers?: Record<string, string>;
  /** Delay before answering; used to provoke AbortController timeouts. */
  delayMs?: number;
  /** Answer with a stream that errors halfway through the body. */
  truncated?: boolean;
  /** How many requests this plan answers before the next plan is used. */
  repeat?: number;
}

export interface Received {
  method: string;
  path: string;
  auth: string | null;
  contentType: string | null;
  body: string | null;
}

export class ChaosServer {
  private plans: Plan[] = [];
  received: Received[] = [];
  private server: ReturnType<typeof Bun.serve> | undefined;

  baseUrl = "";

  plan(...plans: Plan[]): void {
    this.plans.push(...plans);
  }

  get hits(): number {
    return this.received.length;
  }

  get pending(): number {
    return this.plans.length;
  }

  /** Binds a fresh ephemeral port and clears any state left by an earlier test. */
  start(): void {
    this.received = [];
    this.plans = [];
    this.server = Bun.serve({ port: 0, fetch: (request: Request) => this.handle(request) });
    this.baseUrl = `http://127.0.0.1:${this.server.port}`;
  }

  stop(): void {
    if (this.server !== undefined) this.server.stop(true);
    this.server = undefined;
  }

  private next(): Plan {
    const head = this.plans[0];
    if (head === undefined) return { status: 200, body: {} };
    if (head.repeat !== undefined && head.repeat > 1) {
      head.repeat -= 1;
      return head;
    }
    this.plans.shift();
    return head;
  }

  private async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
    this.received.push({
      method: request.method,
      path: `${url.pathname}${url.search}`,
      auth: request.headers.get("Authorization"),
      contentType: request.headers.get("Content-Type"),
      body,
    });
    const plan = this.next();
    if (plan.delayMs !== undefined) {
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), plan.delayMs);
      });
    }
    if (plan.truncated === true) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        start(controller: ReadableStreamDefaultController<Uint8Array>): void {
          controller.enqueue(encoder.encode('{"sid":"IS0000000000000000000000000000000'));
          controller.error(new Error("connection reset by peer"));
        },
      });
      return new Response(stream, { status: plan.status, headers: { "Content-Type": "application/json" } });
    }
    const headers = new Headers(plan.headers ?? {});
    if (plan.raw !== undefined) return new Response(plan.raw, { status: plan.status, headers });
    if (plan.status === 204) return new Response(null, { status: 204, headers });
    headers.set("Content-Type", "application/json");
    return new Response(JSON.stringify(plan.body ?? {}), { status: plan.status, headers });
  }
}

/** Base64 of the UTF-8 bytes of a string, matching the SDK's header encoding. */
export function utf8Base64(value: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(value)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
