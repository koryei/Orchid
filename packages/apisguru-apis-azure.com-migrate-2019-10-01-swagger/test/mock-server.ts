/**
 * Stateful mock HTTP server used by the chaos test suite.
 *
 * Every request consumes the next scripted behaviour, so one test can walk a
 * server through `429 -> 502 -> 200`, a hang, a malformed body or an empty
 * `204` exactly like a flaky upstream would. The last scripted behaviour
 * repeats forever, which keeps "always failing" scripts one line long.
 */

/** One scripted behaviour of the mock server. */
export type Behavior =
  | {
      readonly kind: "json";
      readonly body: unknown;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "text";
      readonly body: string;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "empty";
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "hang";
      readonly ms: number;
    };

/** One request the mock server received. */
export interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Handle on a running mock server. */
export interface MockServer {
  /** Origin of the server, e.g. `http://127.0.0.1:41234`. */
  readonly baseUrl: string;
  /** Every request received so far, in order. */
  readonly requests: RecordedRequest[];
  /** Replace the remaining behaviour queue. */
  script(behaviors: readonly Behavior[]): void;
  /** Stop the server and close open connections. */
  stop(): void;
}

const DEFAULT_BEHAVIOR: Behavior = { kind: "json", body: {} };

/** Resolve after `ms` milliseconds or as soon as `signal` aborts. */
function waitFor(signal: AbortSignal, ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    let settled = false;
    const finish = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish, { once: true });
  });
}

/** Start a stateful mock HTTP server on a random loopback port. */
export function startMockServer(): MockServer {
  const requests: RecordedRequest[] = [];
  let queue: Behavior[] = [DEFAULT_BEHAVIOR];

  const take = (): Behavior => {
    if (queue.length > 1) {
      const next = queue.shift();
      return next ?? DEFAULT_BEHAVIOR;
    }
    return queue[0] ?? DEFAULT_BEHAVIOR;
  };

  const respond = (behavior: Behavior): Response => {
    if (behavior.kind === "json") {
      return new Response(JSON.stringify(behavior.body), {
        status: behavior.status ?? 200,
        headers: { "Content-Type": "application/json", ...(behavior.headers ?? {}) },
      });
    }
    if (behavior.kind === "text") {
      return new Response(behavior.body, {
        status: behavior.status ?? 200,
        headers: behavior.headers ?? {},
      });
    }
    if (behavior.kind === "empty") {
      return new Response(null, {
        status: behavior.status ?? 204,
        headers: behavior.headers ?? {},
      });
    }
    return new Response("late response", { status: 200 });
  };

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      let body = "";
      try {
        body = await request.text();
      } catch {
        body = "";
      }
      requests.push({ url, method: request.method, headers: request.headers, body });
      const behavior = take();
      if (behavior.kind === "hang") {
        await waitFor(request.signal, behavior.ms);
      }
      return respond(behavior);
    },
  });

  return {
    baseUrl: server.url.origin,
    requests,
    script: (behaviors: readonly Behavior[]): void => {
      queue = behaviors.length > 0 ? [...behaviors] : [DEFAULT_BEHAVIOR];
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}
