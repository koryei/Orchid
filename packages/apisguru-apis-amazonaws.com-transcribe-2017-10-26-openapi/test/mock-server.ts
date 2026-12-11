/**
 * Stateful mock Transcribe endpoint used by the chaos suite.
 *
 * Each incoming request shifts one scripted step off the queue, so a single
 * server can replay a full outage: 429 with Retry-After, then a 503, then a
 * success. When the script is empty the server answers `200 {}`.
 *
 * It also models an OAuth identity provider: `/oauth/token` issues tokens and,
 * when `validToken` is set, any request carrying a different bearer token gets
 * a 401 so refresh races can be exercised for real.
 */

/** One scripted response. */
export type Step =
  | { type: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { type: "text"; status: number; body: string; headers?: Record<string, string> }
  | { type: "hang"; ms: number }
  | { type: "close" };

/** A request as observed by the mock. */
export interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly target: string | null;
  readonly body: string;
  readonly authorization: string | null;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Small in-process HTTP mock with a per-request script. */
export class MockTranscribeServer {
  readonly requests: RecordedRequest[] = [];
  readonly script: Step[] = [];
  tokenRequests = 0;
  concurrentTokenRequests = 0;
  maxConcurrentTokenRequests = 0;
  tokenDelayMs = 0;
  tokenTtl = 1;
  /** When set, requests must carry `Bearer <validToken>` or they get a 401. */
  validToken: string | null = null;
  private issued = 0;
  private server: ReturnType<typeof Bun.serve> | null = null;

  /** Queues steps to replay in order. */
  push(...steps: Step[]): this {
    this.script.push(...steps);
    return this;
  }

  /** Queues `count` copies of one step. */
  repeat(count: number, step: Step): this {
    for (let i = 0; i < count; i += 1) {
      this.script.push(step);
    }
    return this;
  }

  /** Requests seen for a given `X-Amz-Target`. */
  targets(): Array<string | null> {
    return this.requests.map((request) => request.target);
  }

  /** Base URL of the running server. */
  get url(): string {
    if (this.server === null) {
      throw new Error("Mock server is not running");
    }
    return this.server.url.toString().replace(/\/+$/, "");
  }

  /** Starts listening on an ephemeral port. */
  start(): this {
    this.server = Bun.serve({
      port: 0,
      fetch: (request: Request): Promise<Response> => this.handle(request),
    });
    return this;
  }

  /** Stops the server and drops pending connections. */
  stop(): void {
    this.server?.stop(true);
    this.server = null;
  }

  private async handleToken(): Promise<Response> {
    this.tokenRequests += 1;
    this.concurrentTokenRequests += 1;
    this.maxConcurrentTokenRequests = Math.max(
      this.maxConcurrentTokenRequests,
      this.concurrentTokenRequests
    );
    try {
      if (this.tokenDelayMs > 0) {
        await delay(this.tokenDelayMs);
      }
      this.issued += 1;
      const token = `token-${this.issued}`;
      if (this.validToken !== null) {
        this.validToken = token;
      }
      return Response.json({ access_token: token, expires_in: this.tokenTtl });
    } finally {
      this.concurrentTokenRequests -= 1;
    }
  }

  private async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const body = await request.text();
    if (url.pathname === "/oauth/token") {
      return this.handleToken();
    }
    const authorization = request.headers.get("Authorization");
    this.requests.push({
      url,
      method: request.method,
      target: request.headers.get("X-Amz-Target"),
      body,
      authorization,
    });
    if (this.validToken !== null && authorization !== `Bearer ${this.validToken}`) {
      return new Response("expired token", { status: 401 });
    }
    const step = this.script.shift();
    if (step === undefined) {
      return Response.json({});
    }
    switch (step.type) {
      case "json":
        return new Response(JSON.stringify(step.body), {
          status: step.status,
          headers: { "Content-Type": "application/json", ...step.headers },
        });
      case "text":
        return new Response(step.body, { status: step.status, headers: step.headers });
      case "hang":
        await delay(step.ms);
        return Response.json({ late: true });
      case "close":
        return new Response("", { status: 599 });
      default:
        return Response.json({});
    }
  }
}
