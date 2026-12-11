/**
 * A stateful mock HTTP server for chaos tests.
 *
 * Each incoming request is recorded and answered with the next scripted
 * behaviour, so a test can replay a realistic failure sequence (429 then 503
 * then 200) or park a request forever to exercise timeouts.
 */

/** One scripted server behaviour. */
export type MockBehaviour =
  | { kind: "json"; body: unknown; status?: number; headers?: Record<string, string> }
  | { kind: "text"; body: string; status: number; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang"; ms: number };

/** One recorded request. */
export interface MockRequest {
  url: string;
  target: string | null;
  authorization: string | null;
  contentType: string | null;
  body: string;
  attempt: number;
}

export interface MockServer {
  baseUrl: string;
  requests: MockRequest[];
  stop(): void;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function respond(behaviour: MockBehaviour): Response | Promise<Response> {
  switch (behaviour.kind) {
    case "hang":
      return delay(behaviour.ms).then(
        () => new Response(JSON.stringify({ late: true }), { status: 200 })
      );
    case "empty":
      return new Response(null, { status: behaviour.status, headers: behaviour.headers });
    case "text":
      return new Response(behaviour.body, { status: behaviour.status, headers: behaviour.headers });
    case "json":
      return new Response(JSON.stringify(behaviour.body), {
        status: behaviour.status ?? 200,
        headers: { "Content-Type": "application/json", ...behaviour.headers },
      });
  }
}

/**
 * Starts a mock on an ephemeral port. `script` is consumed one behaviour per
 * request; once it runs out `fallback` is used.
 */
export function startMockServer(
  script: MockBehaviour[] = [],
  fallback: MockBehaviour = { kind: "json", body: {} }
): MockServer {
  const requests: MockRequest[] = [];
  const queue = [...script];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const body = await request.text();
      requests.push({
        url: request.url,
        target: request.headers.get("X-Amz-Target"),
        authorization: request.headers.get("Authorization"),
        contentType: request.headers.get("Content-Type"),
        body,
        attempt: requests.length + 1,
      });
      return respond(queue.shift() ?? fallback);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop() {
      server.stop(true);
    },
  };
}
