/**
 * Stateful Bun.serve mock used by the chaos suites.
 *
 * Each incoming request is recorded and answered with the next scripted
 * response, so one server can play a 429, then a 502, then a hang, then a
 * malformed body, then a clean 200 in the order a test enqueues them.
 */

/** One scripted reply. */
export interface ScriptedResponse {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

/** One request observed by the mock server. */
export interface RecordedRequest {
  url: string;
  target: string | null;
  body: string;
}

/** Handle on the running mock server and its script queue. */
export interface ChaosServer {
  readonly url: string;
  readonly requests: RecordedRequest[];
  enqueue(...responses: ScriptedResponse[]): void;
  stop(): void;
}

/** Statuses for which the fetch specification forbids a response body. */
const BODILESS = new Set([204, 205, 304]);

/** Starts a mock server on a random loopback port. */
export function startChaosServer(initial: ScriptedResponse[] = []): ChaosServer {
  const queue: ScriptedResponse[] = [...initial];
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const body = await request.text();
      requests.push({
        url: request.url,
        target: request.headers.get("X-Amz-Target"),
        body,
      });
      const next = queue.shift() ?? {};
      const delay = next.delayMs ?? 0;
      if (delay > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, delay);
        });
      }
      const status = next.status ?? 200;
      const payload = BODILESS.has(status) ? null : (next.body ?? "");
      return new Response(payload, {
        status,
        headers: { "Content-Type": "application/json", ...next.headers },
      });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    enqueue: (...responses: ScriptedResponse[]): void => {
      queue.push(...responses);
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** A 200 reply carrying `body` as JSON. */
export function ok(body: unknown = { ok: true }): ScriptedResponse {
  return { status: 200, body: JSON.stringify(body) };
}

/** A reply with an explicit status, headers and raw body. */
export function reply(
  status: number,
  headers: Record<string, string> = {},
  body = ""
): ScriptedResponse {
  return { status, headers, body };
}

/** A reply that is delayed past a client timeout. */
export function hang(delayMs: number): ScriptedResponse {
  return { status: 200, body: JSON.stringify({ late: true }), delayMs };
}
