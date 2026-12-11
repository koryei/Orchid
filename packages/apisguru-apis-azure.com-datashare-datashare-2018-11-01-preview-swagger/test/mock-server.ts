/**
 * Stateful chaos mock HTTP server built on `Bun.serve`.
 *
 * Every incoming request is recorded (method, path, query, headers, body) and
 * answered with the next scripted behaviour, so a single mock can replay
 * flaky sequences (429 with Retry-After, 502/503/504 outages, hangs for
 * timeouts, malformed JSON and empty 204 responses) per request.
 */

/** One scripted response of the mock server. */
export type Behavior =
  | {
      readonly kind: "json";
      readonly body: unknown;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "raw";
      readonly text: string;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "empty";
      readonly status: number;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "hang"; readonly ms: number };

/** One recorded request received by the mock server. */
export interface MockRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: URLSearchParams;
  readonly headers: Record<string, string>;
  readonly body: string;
}

/** Handle over a running chaos mock server. */
export interface ChaosMock {
  readonly baseUrl: string;
  readonly requests: MockRequest[];
  push(...behaviors: Behavior[]): void;
  script(behaviors: readonly Behavior[]): void;
  fallback(behavior: Behavior): void;
  reset(): void;
  stop(): void;
}

async function respond(behavior: Behavior): Promise<Response> {
  if (behavior.kind === "json") {
    return new Response(JSON.stringify(behavior.body), {
      status: behavior.status ?? 200,
      headers: { "Content-Type": "application/json", ...behavior.headers },
    });
  }
  if (behavior.kind === "raw") {
    return new Response(behavior.text, {
      status: behavior.status ?? 200,
      headers: behavior.headers,
    });
  }
  if (behavior.kind === "empty") {
    return new Response(null, { status: behavior.status, headers: behavior.headers });
  }
  await new Promise<void>((resolve) => {
    setTimeout(resolve, behavior.ms);
  });
  return new Response(JSON.stringify({ value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** Start a chaos mock on an ephemeral localhost port. */
export function startChaosMock(): ChaosMock {
  const requests: MockRequest[] = [];
  let queue: Behavior[] = [];
  let fallbackBehavior: Behavior = { kind: "json", body: { value: [] } };

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = await request.text();
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      requests.push({ method: request.method, pathname: url.pathname, search: url.searchParams, headers, body });
      const behavior = queue.shift() ?? fallbackBehavior;
      return respond(behavior);
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    push: (...behaviors: Behavior[]): void => {
      queue.push(...behaviors);
    },
    script: (behaviors: readonly Behavior[]): void => {
      queue = [...behaviors];
    },
    fallback: (behavior: Behavior): void => {
      fallbackBehavior = behavior;
    },
    reset: (): void => {
      queue = [];
      requests.length = 0;
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** Run a test body against a fresh mock that is always stopped afterwards. */
export async function withMock(run: (mock: ChaosMock) => Promise<void>): Promise<void> {
  const mock = startChaosMock();
  try {
    await run(mock);
  } finally {
    mock.stop();
  }
}
