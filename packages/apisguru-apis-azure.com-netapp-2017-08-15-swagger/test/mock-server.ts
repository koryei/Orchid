/**
 * Stateful chaos mock HTTP server for the NetApp SDK test suites.
 *
 * A real `Bun.serve` listener is scripted per request: the first request gets
 * the first scripted step, the second request the second step and every later
 * request repeats the last step. Steps can rate-limit with `Retry-After`,
 * simulate 502/503/504 outages, answer with malformed JSON, return an empty
 * 204, or hang until the client aborts.
 *
 * The SDK pins its origin to the Azure management host (SSRF guard), so
 * {@link ChaosServer.fetch} keeps the client-facing URL intact and forwards
 * the request to the local listener instead of resolving the public host.
 */
import type { FetchLike } from "../src/client";

/** One scripted HTTP response. */
export interface Step {
  readonly status: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly delayMs?: number;
  readonly hang?: boolean;
}

/** One request as observed by the listener. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

const JSON_HEADERS: Readonly<Record<string, string>> = { "Content-Type": "application/json" };

/** A JSON 200 response. */
export function ok(body: unknown): Step {
  return { status: 200, headers: JSON_HEADERS, body: JSON.stringify(body) };
}

/** A JSON 201 response. */
export function created(body: unknown): Step {
  return { status: 201, headers: JSON_HEADERS, body: JSON.stringify(body) };
}

/** A JSON error response with optional extra headers (for example `Retry-After`). */
export function failure(
  status: number,
  headers: Readonly<Record<string, string>> = {},
  body: unknown = { code: `E${status}`, message: `upstream ${status}` }
): Step {
  return { status, headers: { ...JSON_HEADERS, ...headers }, body: JSON.stringify(body) };
}

/** A response whose body is not valid JSON. */
export function malformed(status = 200): Step {
  return { status, headers: JSON_HEADERS, body: "{not-json" };
}

/** A response without a body (204 / 202 / 304). */
export function empty(status = 204): Step {
  return { status };
}

/** A response that never completes until the client aborts. */
export function hang(): Step {
  return { status: 200, hang: true };
}

/** A step that waits before answering. */
export function delayed(step: Step, delayMs: number): Step {
  return { ...step, delayMs };
}

/** Scriptable stateful mock listener. */
export class ChaosServer {
  private steps: Step[] = [];
  private readonly seen: RecordedRequest[] = [];
  private listener: ReturnType<typeof Bun.serve> | undefined;

  /** Base URL of the running listener. */
  get url(): string {
    if (this.listener === undefined) {
      throw new Error("ChaosServer is not started");
    }
    return `http://127.0.0.1:${this.listener.port}`;
  }

  /** Every request received so far, in arrival order. */
  get requests(): readonly RecordedRequest[] {
    return this.seen;
  }

  /** Number of requests received so far. */
  get hits(): number {
    return this.seen.length;
  }

  /** Start listening on an ephemeral loopback port. */
  start(): this {
    if (this.listener === undefined) {
      this.listener = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        fetch: (request) => this.handle(request),
      });
    }
    return this;
  }

  /** Stop the listener and drop every open connection. */
  stop(): void {
    this.listener?.stop(true);
    this.listener = undefined;
  }

  /** Clear scripted steps and recorded requests between tests. */
  reset(): void {
    this.steps = [];
    this.seen.length = 0;
  }

  /** Install a new response script. */
  script(steps: readonly Step[]): this {
    this.steps = [...steps];
    return this;
  }

  /** Fetch implementation that routes the SDK request to this listener. */
  fetch(): FetchLike {
    return async (input, init) => {
      const target = new URL(input instanceof Request ? input.url : String(input));
      const local = new URL(`${target.pathname}${target.search}`, this.url);
      const requestInit: RequestInit = {
        method: init?.method,
        headers: init?.headers,
        signal: init?.signal,
      };
      if (init?.body !== undefined && init.body !== null) {
        requestInit.body = init.body;
      }
      return fetch(local, requestInit);
    };
  }

  private async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });
    const body = await request.text();
    this.seen.push({
      method: request.method,
      path: url.pathname,
      search: url.search,
      headers,
      body,
    });
    const index = this.seen.length - 1;
    const scripted = this.steps[Math.min(index, this.steps.length - 1)];
    const step: Step = scripted ?? ok({});
    if (step.hang) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 5_000);
        request.signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
      return new Response(null, { status: 499 });
    }
    if (step.delayMs !== undefined && step.delayMs > 0) {
      await Bun.sleep(step.delayMs);
    }
    return new Response(step.body ?? null, { status: step.status, headers: step.headers });
  }
}
