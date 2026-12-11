/**
 * Stateful mock HTTP server used by the chaos suites.
 *
 * Each incoming request consumes the next scripted step, so a single server can
 * model a sequence like `429 -> 503 -> 200` or hang forever on the third call.
 * The last step repeats once the script runs out, which keeps outage scenarios
 * (always 503) short to express.
 */

/** One request as the mock server observed it. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly target: string | null;
  readonly authorization: string | null;
  readonly body: string | undefined;
}

/** Produces the response for the request at `callIndex`. */
export type MockStep = (req: Request, callIndex: number) => Response | Promise<Response>;

/** A running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly calls: RecordedRequest[];
  stop(): void;
}

/** Starts a mock server on an ephemeral port and replays `steps`. */
export function startMock(steps: MockStep[]): MockServer {
  const calls: RecordedRequest[] = [];
  let index = 0;

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req: Request): Promise<Response> {
      const callIndex = index;
      index += 1;
      const target = req.headers.get("X-Amz-Target");
      const authorization = req.headers.get("Authorization");
      const body = req.body === null ? undefined : await req.text();
      calls.push({ method: req.method, url: req.url, target, authorization, body });
      const step = steps[Math.min(callIndex, steps.length - 1)];
      if (step === undefined) {
        throw new Error("mock server has no step for this request");
      }
      return step(req, callIndex);
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

/** JSON response helper. */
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

/** Plain-text response helper. */
export function textResponse(
  text: string,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(text, {
    status,
    headers: { "Content-Type": "text/plain", ...headers },
  });
}

/** Empty response helper, for 204-style operations. */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** A step that stalls for `ms` before answering, modelling a hung socket. */
export function hang(ms: number, then?: () => Response): MockStep {
  return async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
    return then === undefined ? jsonResponse({}) : then();
  };
}
