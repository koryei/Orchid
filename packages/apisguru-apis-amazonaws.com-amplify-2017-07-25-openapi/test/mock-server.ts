/**
 * Stateful local HTTP mock used by the chaos suites.
 *
 * Every request is recorded and answered from a scripted queue, so a test can
 * describe a whole outage (429, then 502, then success) and assert exactly how
 * many attempts the SDK made. A reply may also be a function of the request,
 * which makes the mock stateful: the answer can depend on the request count,
 * the headers or the body that was sent.
 */

export type Reply =
  | { kind: "json"; body: unknown; status?: number; headers?: Record<string, string> }
  | { kind: "raw"; body: string; status?: number; headers?: Record<string, string> }
  | { kind: "empty"; status?: number; headers?: Record<string, string> }
  | { kind: "hang"; ms: number };

export type ReplySource = Reply | ((request: RecordedRequest) => Reply);

/** One request as the mock saw it. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly url: string;
  readonly authorization: string | null;
  readonly body: string;
}

/** A JSON reply, optionally with a status code and extra headers. */
export function jsonReply(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Reply {
  return { kind: "json", body, status, headers };
}

/** A reply with a verbatim body, used for malformed or non-JSON payloads. */
export function rawReply(
  body: string,
  status = 200,
  headers: Record<string, string> = {}
): Reply {
  return { kind: "raw", body, status, headers };
}

/** A bodyless reply, used for 204 and 200-with-no-content responses. */
export function emptyReply(status = 204): Reply {
  return { kind: "empty", status };
}

/** A reply that never arrives quickly, used to exercise timeouts. */
export function hangReply(ms = 500): Reply {
  return { kind: "hang", ms };
}

/** A real Bun HTTP server whose behaviour changes per request. */
export class MockServer {
  private server: ReturnType<typeof Bun.serve> | null = null;
  private script: ReplySource[] = [];
  private fallback: ReplySource = jsonReply({});
  readonly requests: RecordedRequest[] = [];

  /** Base URL of the running server. */
  get url(): string {
    if (this.server === null) {
      throw new Error("mock server is not running");
    }
    return `http://127.0.0.1:${this.server.port}`;
  }

  /** Binds an ephemeral port and starts answering requests. */
  start(): this {
    if (this.server === null) {
      this.server = Bun.serve({ port: 0, fetch: (request) => this.handle(request) });
    }
    return this;
  }

  /** Stops the server and drops every pending connection. */
  stop(): void {
    if (this.server !== null) {
      this.server.stop(true);
      this.server = null;
    }
  }

  /** Clears the script, the request log and installs a new fallback reply. */
  reset(fallback: ReplySource = jsonReply({})): void {
    this.script = [];
    this.fallback = fallback;
    this.requests.length = 0;
  }

  /** Queues replies consumed one per request, in order. */
  push(...replies: ReplySource[]): void {
    this.script.push(...replies);
  }

  /** Replaces the reply used once the script is exhausted. */
  setFallback(reply: ReplySource): void {
    this.fallback = reply;
  }

  private next(request: RecordedRequest): Reply {
    const source = this.script.shift() ?? this.fallback;
    return typeof source === "function" ? source(request) : source;
  }

  private async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const body = await request.text();
    const recorded: RecordedRequest = {
      method: request.method,
      path: url.pathname,
      search: url.search,
      url: request.url,
      authorization: request.headers.get("authorization"),
      body,
    };
    this.requests.push(recorded);

    const reply = this.next(recorded);
    if (reply.kind === "hang") {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, reply.ms);
        request.signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
      return new Response(null, { status: 204 });
    }
    if (reply.kind === "empty") {
      return new Response(null, { status: reply.status ?? 204, headers: reply.headers });
    }
    const headers = { "Content-Type": "application/json", ...reply.headers };
    if (reply.kind === "raw") {
      return new Response(reply.body, { status: reply.status ?? 200, headers });
    }
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200, headers });
  }
}
