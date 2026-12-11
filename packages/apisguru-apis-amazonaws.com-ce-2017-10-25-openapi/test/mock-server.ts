/**
 * Stateful local HTTP mock used by the chaos suite.
 *
 * Every incoming request is recorded and answered with the next scripted
 * response, so a test can describe a sequence such as "429 with Retry-After,
 * then 503, then 200" and assert exactly how many requests the SDK made.
 * Route-scoped queues keep interleaved traffic (for example an OAuth token
 * endpoint racing SDK calls) deterministic.
 */

/** One scripted response, popped from the queue in request order. */
export interface MockScript {
  status?: number;
  headers?: Record<string, string>;
  body?: string;
  /** Delay before answering, used to trigger client timeouts. */
  delayMs?: number;
}

/** A URL substring and the responses served for matching requests. */
export interface MockRoute {
  match: string;
  scripts: MockScript[];
}

/** One request observed by the mock. */
export interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/** Handle over a running mock server. */
export interface MockHandle {
  baseUrl: string;
  requests: RecordedRequest[];
  remaining: () => number;
  push: (script: MockScript) => void;
  stop: () => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Starts a mock server on a random loopback port with the given script queue. */
export function startMock(scripts: MockScript[] = [], routes: MockRoute[] = []): MockHandle {
  const queue: MockScript[] = [...scripts];
  const routeQueues = routes.map((route) => ({ match: route.match, queue: [...route.scripts] }));
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req: Request): Promise<Response> {
      const text = await req.text();
      requests.push({
        url: req.url,
        method: req.method,
        headers: Object.fromEntries(req.headers),
        body: text === "" ? undefined : text,
      });
      const route = routeQueues.find((entry) => req.url.includes(entry.match));
      const script =
        route !== undefined && route.queue.length > 0
          ? (route.queue.shift() as MockScript)
          : (queue.shift() ?? { status: 200, body: "{}" });
      if (script.delayMs !== undefined) {
        await sleep(script.delayMs);
      }
      const status = script.status ?? 200;
      const body = status === 204 || status === 304 ? null : (script.body ?? "");
      return new Response(body, { status, headers: script.headers });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    remaining: () => queue.length,
    push: (script: MockScript) => {
      queue.push(script);
    },
    stop: () => {
      server.stop(true);
    },
  };
}

/** Script helper for a JSON response. */
export function jsonScript(body: unknown, status = 200): MockScript {
  return {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
    body: JSON.stringify(body),
  };
}

/** Parses the JSON body of one recorded request. */
export function sentBody(request: RecordedRequest | undefined): Record<string, unknown> {
  if (request === undefined || request.body === undefined) {
    throw new Error("expected a recorded request with a body");
  }
  return JSON.parse(request.body) as Record<string, unknown>;
}
