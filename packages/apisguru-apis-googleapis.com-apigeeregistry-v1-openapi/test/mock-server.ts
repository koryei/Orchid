/**
 * Stateful chaos mock HTTP server for the Apigee Registry SDK tests.
 *
 * Each request consumes the next step of a script, so a test can describe an
 * exact failure sequence (429 with Retry-After, then 503, then a hang) and
 * assert how many attempts the SDK made.
 */

/** One scripted response. */
export interface ChaosStep {
  /** HTTP status (default 200). */
  status?: number;
  /** Raw response body (default `{"ok":true}`). */
  body?: string;
  /** Extra response headers. */
  headers?: Record<string, string>;
  /** Milliseconds to wait before answering. */
  delayMs?: number;
  /** Never answer; the request hangs until the client aborts. */
  hang?: boolean;
  /** Destroy the connection instead of answering. */
  drop?: boolean;
}

/** A recorded request. */
export interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  headers: Record<string, string>;
  body: string;
}

/** Handle to a running chaos server. */
export interface ChaosServer {
  url: string;
  requests: RecordedRequest[];
  close(): void;
}

/**
 * Start a Bun HTTP server that plays `steps` in order.
 * When the script is exhausted the last step repeats, so a retry storm can be
 * tested without listing every attempt.
 */
export function startChaosServer(steps: readonly ChaosStep[]): ChaosServer {
  const requests: RecordedRequest[] = [];
  let index = 0;
  const script = steps.length > 0 ? steps : [{ status: 200 }];

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key] = value;
      });
      requests.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        headers,
        body: request.method === "GET" || request.method === "DELETE" ? "" : await request.text(),
      });
      const step = script[Math.min(index, script.length - 1)] ?? { status: 200 };
      index += 1;
      if (step.hang === true) {
        await new Promise(() => undefined);
      }
      if (step.delayMs !== undefined && step.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      if (step.drop === true) {
        throw new Error("connection dropped by chaos server");
      }
      return new Response(step.body ?? '{"ok":true}', {
        status: step.status ?? 200,
        headers: { "Content-Type": "application/json", ...(step.headers ?? {}) },
      });
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    close: () => {
      server.stop(true);
    },
  };
}
