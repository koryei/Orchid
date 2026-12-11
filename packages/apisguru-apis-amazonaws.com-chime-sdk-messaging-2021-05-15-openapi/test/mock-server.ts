/**
 * Stateful in-process HTTP mock used by the chaos test suites.
 *
 * A single Bun.serve instance answers every request through a swappable
 * handler, so a test can script a whole sequence of responses (429 with
 * Retry-After, 502/503/504 outages, hangs, malformed JSON, empty 204s) and
 * inspect exactly what the SDK sent on each attempt.
 */

export interface RecordedRequest {
  readonly index: number;
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly authorization: string | null;
  readonly bearer: string | null;
  readonly contentType: string | null;
  readonly body: string;
}

export type MockHandler = (request: RecordedRequest) => Response | Promise<Response>;

export interface MockServer {
  readonly url: string;
  readonly requests: RecordedRequest[];
  setHandler(handler: MockHandler): void;
  reset(handler: MockHandler): void;
  stop(): void;
}

function toRecorded(index: number, req: Request, body: string): RecordedRequest {
  const url = new URL(req.url);
  return {
    index,
    method: req.method,
    path: url.pathname,
    url: req.url,
    authorization: req.headers.get("authorization"),
    bearer: req.headers.get("x-amz-chime-bearer"),
    contentType: req.headers.get("content-type"),
    body,
  };
}

/** Starts a mock server on an ephemeral port. */
export function startMockServer(handler: MockHandler): MockServer {
  const requests: RecordedRequest[] = [];
  let current = handler;
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      const recorded = toRecorded(requests.length, req, body);
      requests.push(recorded);
      return current(recorded);
    },
  });
  const url = `http://127.0.0.1:${server.port}`;
  return {
    url,
    requests,
    setHandler(next: MockHandler): void {
      current = next;
    },
    reset(next: MockHandler): void {
      requests.length = 0;
      current = next;
    },
    stop(): void {
      server.stop(true);
    },
  };
}

/** A JSON response. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A plain-text response, used for non-JSON error payloads. */
export function textResponse(
  body: string,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

/** An empty 204 response. */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** A 429 with a Retry-After header. */
export function rateLimited(retryAfter: string): Response {
  return textResponse("rate limited", 429, { "Retry-After": retryAfter });
}

/** A scripted step: either a factory (fresh response per request) or a value. */
export type ScriptStep = () => Response | Promise<Response>;

/** Turns a response or a factory into a fresh-response factory. */
export function step(value: Response | ScriptStep): ScriptStep {
  if (typeof value === "function") {
    return value;
  }
  const template = value;
  return () => template.clone();
}

/**
 * Returns a handler that plays `script` in order and then repeats its last
 * entry, so a test can describe an outage precisely. Every step yields a fresh
 * Response because a body can only be consumed once.
 */
export function scripted(script: Array<Response | ScriptStep>): MockHandler {
  const steps = script.map(step);
  return (request: RecordedRequest) => {
    const chosen = steps[Math.min(request.index, steps.length - 1)];
    if (chosen === undefined) {
      return jsonResponse({ ok: true });
    }
    return chosen();
  };
}

/** A handler that hangs until the client aborts. */
export function hanging(ms = 60): MockHandler {
  return async (): Promise<Response> => {
    await Bun.sleep(ms);
    return jsonResponse({ late: true });
  };
}
