/**
 * Stateful mock HTTP server helpers for the chaos suite.
 *
 * Every request advances the mock state, so a scenario can answer 429, then
 * 502, then 200 for the same URL and the client has to react to each step.
 */

export interface MockStep {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

export interface RecordedRequest {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

export interface MockServer {
  baseUrl: string;
  readonly hits: number;
  readonly requests: readonly RecordedRequest[];
  stop(): void;
}

export type MockHandler = (hit: number, request: Request) => MockStep | Promise<MockStep>;

/** Start a Bun HTTP server whose response changes with every request. */
export function startMockServer(handler: MockHandler): MockServer {
  const requests: RecordedRequest[] = [];
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      hits += 1;
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        url: url.toString(),
        headers: request.headers,
        body: request.method === "GET" || request.method === "DELETE" ? null : await request.text(),
      });
      const step = await handler(hits, request);
      if (step.delayMs !== undefined && step.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      return new Response(step.body ?? null, {
        status: step.status ?? 200,
        headers: step.headers,
      });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    get hits() {
      return hits;
    },
    get requests() {
      return requests;
    },
    stop() {
      server.stop(true);
    },
  };
}

/** Serve a fixed script; the last step repeats once the script is exhausted. */
export function scriptedMock(steps: readonly MockStep[]): MockServer {
  return startMockServer((hit) => {
    const index = Math.min(hit - 1, steps.length - 1);
    return steps[index] ?? { status: 200 };
  });
}

/** A JSON step. */
export function jsonStep(body: unknown, status = 200, headers: Record<string, string> = {}): MockStep {
  return {
    status,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  };
}

/** A raw text step. */
export function textStep(body: string, status = 200, headers: Record<string, string> = {}): MockStep {
  return { status, body, headers };
}

/** Resolve after `ms` milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
