/**
 * Stateful chaos mock HTTP server shared by the chaos and OAuth test suites.
 *
 * Every request pops the next scripted behaviour, so a single endpoint can
 * answer 429, then 503, then hang, then succeed. When the script runs dry the
 * last behaviour repeats, which is what a retry-exhaustion test needs.
 */

/** One recorded inbound request. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly apiVersion: string | null;
}

/** What the mock answers next. */
export type Behavior =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number };

/** Running mock server handle. */
export interface ChaosServer {
  readonly url: string;
  readonly requests: RecordedRequest[];
  /** Replace the remaining script. */
  script(...behaviors: Behavior[]): void;
  /** Number of requests received so far. */
  count(): number;
  /** Shut the server down. */
  stop(): void;
}

const DEFAULT_BEHAVIOR: Behavior = { kind: "json", status: 200, body: { ok: true } };

function toResponse(behavior: Behavior): Response | Promise<Response> {
  switch (behavior.kind) {
    case "json":
      return new Response(JSON.stringify(behavior.body), {
        status: behavior.status,
        headers: { "Content-Type": "application/json", ...behavior.headers },
      });
    case "text":
      return new Response(behavior.body, { status: behavior.status, headers: behavior.headers });
    case "empty":
      return new Response(null, { status: behavior.status });
    case "hang":
      return new Promise<Response>((resolve) => {
        setTimeout(() => {
          resolve(Response.json({ late: true }));
        }, behavior.ms);
      });
  }
}

/**
 * Start a local stateful mock.
 *
 * @returns the server handle, already listening on an ephemeral port
 */
export function createChaosServer(): ChaosServer {
  const requests: RecordedRequest[] = [];
  const queue: Behavior[] = [];
  let last: Behavior = DEFAULT_BEHAVIOR;

  const server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("Authorization"),
        apiVersion: url.searchParams.get("api-version"),
      });
      const next = queue.shift();
      const behavior = next ?? last;
      last = behavior;
      return toResponse(behavior);
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    script: (...behaviors: Behavior[]) => {
      queue.length = 0;
      queue.push(...behaviors);
      last = behaviors[0] ?? DEFAULT_BEHAVIOR;
    },
    count: () => requests.length,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Message of the error thrown by `run`, or an empty string. */
export async function messageOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}
