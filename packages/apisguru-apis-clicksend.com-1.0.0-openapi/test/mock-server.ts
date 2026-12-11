/**
 * Stateful in-process HTTP mock shared by the chaos suites and the benchmark.
 *
 * Every request is recorded and handed to a script callback together with its
 * index, so a scenario can change behaviour per request (429 with Retry-After,
 * 502/503/504 outages, hangs for timeouts, malformed JSON, empty 204 bodies).
 */

/** One request as observed by the mock server. */
export interface MockRequest {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string;
}

/** What the mock should answer for one request. */
export interface MockReply {
  status?: number;
  body?: string | null;
  headers?: Record<string, string>;
  /** Artificial latency before answering (used for refresh races). */
  delayMs?: number;
  /** Never answer until the client aborts the request (timeout scenario). */
  hang?: boolean;
}

/** Per-request scenario callback. */
export type MockScript = (request: MockRequest, index: number) => MockReply | Promise<MockReply>;

/** Handle to a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: MockRequest[];
  stop(): void;
}

const HANG_FALLBACK_MS = 2_000;
const running: { stop: () => void; handle: MockServer }[] = [];

/** JSON reply helper. */
export function jsonReply(
  payload: unknown,
  status = 200,
  headers: Record<string, string> = {}
): MockReply {
  return {
    status,
    body: JSON.stringify(payload),
    headers: { "Content-Type": "application/json", ...headers },
  };
}

/** Raw-text reply helper (malformed JSON, plain errors). */
export function textReply(
  text: string,
  status = 200,
  headers: Record<string, string> = {}
): MockReply {
  return { status, body: text, headers };
}

/** Empty-body reply helper (204 / 304 style responses). */
export function emptyReply(status = 204): MockReply {
  return { status, body: null };
}

/** Wait for `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a mock HTTP server driven by `script`. Stop it with `stopMock` or `stopAllMocks`. */
export function startMock(script: MockScript): MockServer {
  const requests: MockRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const body = await req.text();
      const request: MockRequest = { method: req.method, url, headers: req.headers, body };
      const index = requests.length;
      requests.push(request);
      const reply = await script(request, index);
      if ((reply.delayMs ?? 0) > 0) {
        await delay(reply.delayMs ?? 0);
      }
      if (reply.hang) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, HANG_FALLBACK_MS);
          if (req.signal.aborted) {
            clearTimeout(timer);
            resolve();
            return;
          }
          req.signal.addEventListener(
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
      return new Response(reply.body ?? null, {
        status: reply.status ?? 200,
        headers: reply.headers ?? {},
      });
    },
  });
  const handle: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      const at = running.findIndex((entry) => entry.handle === handle);
      if (at >= 0) {
        running.splice(at, 1);
      }
      server.stop(true);
    },
  };
  running.push({
    stop: () => {
      server.stop(true);
    },
    handle,
  });
  return handle;
}

/** Stop every mock started since the last sweep (used from `afterEach`). */
export function stopAllMocks(): void {
  for (const entry of running.splice(0)) {
    entry.stop();
  }
}
