/**
 * Stateful local mock HTTP server used by the chaos and OAuth refresh race
 * suites. Backed by `Bun.serve` on an ephemeral port so every scenario talks
 * real HTTP over a real socket.
 *
 * A scenario is either a script (a list of behaviours consumed in order, then a
 * fallback) or a handler function that decides per request from what it sees
 * (headers, body, running counters) - which is what makes the mock stateful.
 */

/** One canned server response. */
export type MockBehavior =
  | { kind: "json"; body: unknown; status?: number; headers?: Record<string, string> }
  | { kind: "text"; body: string; status: number; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang" };

/** One request as observed by the mock server. */
export interface RecordedRequest {
  target: string | null;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

/** Decides the behaviour of the mock for one request. */
export type MockHandler = (request: RecordedRequest) => MockBehavior;

/** A running mock server. */
export interface MockServer {
  /** Origin the server listens on, e.g. `http://127.0.0.1:53421`. */
  url: string;
  /** Every request the server handled, in arrival order. */
  seen: RecordedRequest[];
  /** Resolves hung handlers, force-closes the server and frees the port. */
  stop: () => void;
}

function toResponse(behavior: Exclude<MockBehavior, { kind: "hang" }>): Response {
  switch (behavior.kind) {
    case "json":
      return new Response(JSON.stringify(behavior.body), {
        status: behavior.status ?? 200,
        headers: { "Content-Type": "application/json", ...(behavior.headers ?? {}) },
      });
    case "text":
      return new Response(behavior.body, {
        status: behavior.status,
        headers: behavior.headers ?? {},
      });
    case "empty":
      return new Response(null, { status: behavior.status });
  }
}

/**
 * Starts a mock server.
 *
 * @param script ordered behaviours, or a handler deciding per request.
 * @param fallback behaviour used once an ordered script is exhausted.
 */
export function startMock(
  script: MockBehavior[] | MockHandler,
  fallback?: MockBehavior
): MockServer {
  const seen: RecordedRequest[] = [];
  const pending: Array<() => void> = [];
  let index = 0;

  const nextBehavior = (request: RecordedRequest): MockBehavior => {
    if (typeof script === "function") {
      return script(request);
    }
    const behavior = script[index] ?? fallback ?? { kind: "json", body: {} };
    index += 1;
    return behavior;
  };

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const body = await request.text();
      const recorded: RecordedRequest = {
        target: request.headers.get("x-amz-target"),
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      };
      seen.push(recorded);
      const behavior = nextBehavior(recorded);
      if (behavior.kind === "hang") {
        return new Promise<Response>((resolve) => {
          pending.push(() => resolve(new Response("late", { status: 200 })));
        });
      }
      return toResponse(behavior);
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    seen,
    stop: () => {
      for (const resolve of pending.splice(0)) {
        resolve();
      }
      server.stop(true);
    },
  };
}
