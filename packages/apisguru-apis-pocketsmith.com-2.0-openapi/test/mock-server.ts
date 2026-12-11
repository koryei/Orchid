/**
 * Stateful Bun.serve mock HTTP server.
 *
 * Each incoming request consumes the next scripted step, so a test can make the
 * behaviour change per request (429 with Retry-After, 502/503/504, a hang for
 * timeouts, malformed JSON, an empty 204). The last step repeats forever.
 */
export interface MockStep {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

export interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly auth: string | null;
  readonly contentType: string | null;
  readonly body: string | null;
}

export interface MockServer {
  readonly baseUrl: string;
  readonly calls: CapturedRequest[];
  stop(): void;
}

export function startMock(steps: MockStep[]): MockServer {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const body = await request.text();
      calls.push({
        url: request.url,
        method: request.method,
        auth: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      const step = steps[Math.min(index, steps.length - 1)] ?? {};
      index += 1;
      const status = step.status ?? 200;
      const respond = (): Response =>
        new Response(status === 204 ? null : (step.body ?? ""), {
          status,
          headers: step.headers ?? { "content-type": "application/json" },
        });
      if (step.delayMs && step.delayMs > 0) {
        return await new Promise<Response>((resolve) => setTimeout(() => resolve(respond()), step.delayMs));
      }
      return respond();
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}/v2`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Runs `fn` against a fresh mock server and always shuts it down. */
export async function withMock<T>(steps: MockStep[], fn: (mock: MockServer) => Promise<T>): Promise<T> {
  const mock = startMock(steps);
  try {
    return await fn(mock);
  } finally {
    mock.stop();
  }
}
