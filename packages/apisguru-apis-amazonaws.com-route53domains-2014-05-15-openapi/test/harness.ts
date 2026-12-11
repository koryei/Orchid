/**
 * Owned handle around a local Bun HTTP server used by the chaos suites.
 *
 * The mock keeps every request it saw and answers each one from a script, so a
 * test can describe a whole failure sequence (429 -> 503 -> 200) instead of a
 * single static response.
 */

/** One request as the mock server observed it. */
export interface RecordedRequest {
  readonly url: string;
  readonly target: string;
  readonly body: string;
}

/** One scripted answer. */
export type Behavior =
  | {
      readonly kind: "respond";
      readonly status: number;
      readonly body?: string;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "hang"; readonly ms: number };

/** A JSON answer with the AWS JSON 1.1 content type. */
export function jsonBehavior(
  body: unknown,
  status = 200,
  headers?: Record<string, string>
): Behavior {
  return {
    kind: "respond",
    status,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  };
}

/** A raw (possibly malformed) answer. */
export function rawBehavior(
  body: string,
  status = 200,
  headers?: Record<string, string>
): Behavior {
  return { kind: "respond", status, body, headers };
}

/** A throttling answer carrying a `Retry-After` header. */
export function throttleBehavior(retryAfter: string): Behavior {
  return jsonBehavior({ __type: "ThrottlingException", message: "rate exceeded" }, 429, {
    "Retry-After": retryAfter,
  });
}

/** A transient outage answer. */
export function outageBehavior(status: 502 | 503 | 504): Behavior {
  return rawBehavior(`upstream ${status}`, status);
}

/** An answer that never arrives within the client timeout. */
export function hangBehavior(ms = 250): Behavior {
  return { kind: "hang", ms };
}

/** Minimal shape of the Bun server handle this mock needs. */
interface ServerHandle {
  readonly port: number;
  stop(closeActiveConnections?: boolean): void;
}

/** Local server whose answers change per request. */
export class ChaosServer {
  private readonly script: Behavior[] = [];
  private readonly recorded: RecordedRequest[] = [];
  private handle: ServerHandle | null = null;
  private fallbackBehavior: Behavior = jsonBehavior({});

  /** Starts the server if it is not running yet. */
  start(): this {
    if (this.handle !== null) {
      return this;
    }
    this.handle = Bun.serve({
      port: 0,
      fetch: (request: Request): Promise<Response> => this.handleRequest(request),
    }) as unknown as ServerHandle;
    return this;
  }

  /** Base URL of the running server, for the client's `baseUrl` option. */
  get baseUrl(): string {
    if (this.handle === null) {
      throw new Error("chaos server is not started");
    }
    return `http://127.0.0.1:${this.handle.port}`;
  }

  /** Every request received so far. */
  get requests(): readonly RecordedRequest[] {
    return this.recorded;
  }

  /** Number of requests received so far. */
  get hits(): number {
    return this.recorded.length;
  }

  /** Appends scripted answers, consumed one per request. */
  enqueue(...behaviors: Behavior[]): this {
    this.script.push(...behaviors);
    return this;
  }

  /** Answer used once the script is exhausted. */
  fallback(behavior: Behavior): this {
    this.fallbackBehavior = behavior;
    return this;
  }

  /** Clears the script, the fallback and the recorded requests. */
  reset(): void {
    this.script.length = 0;
    this.recorded.length = 0;
    this.fallbackBehavior = jsonBehavior({});
  }

  /** Stops the server. */
  stop(): void {
    if (this.handle !== null) {
      this.handle.stop(true);
      this.handle = null;
    }
  }

  private async handleRequest(request: Request): Promise<Response> {
    const body = await request.text();
    this.recorded.push({
      url: request.url,
      target: request.headers.get("X-Amz-Target") ?? "",
      body,
    });
    const next = this.script.shift() ?? this.fallbackBehavior;
    if (next.kind === "hang") {
      await new Promise((resolve) => setTimeout(resolve, next.ms));
      return new Response("late", { status: 200 });
    }
    const init: ResponseInit = { status: next.status };
    if (next.headers !== undefined) {
      init.headers = next.headers;
    }
    return new Response(next.body ?? null, init);
  }
}
