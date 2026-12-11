/**
 * Stateful chaos mock of the Azure Remediations API.
 *
 * Backed by a real `Bun.serve` instance so the SDK talks to a socket like it
 * would in production, while every request is scripted by a queue of
 * {@link Scripted} steps: transient outages, rate limits with `Retry-After`,
 * hanging responses for timeout tests, malformed JSON, empty `204`s and OAuth
 * rejections.
 */

/** What the mock should answer for one request. */
export interface Scripted {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  /** Send the raw string instead of JSON-encoding `body`. */
  readonly raw?: string;
  /** Delay in milliseconds before answering. */
  readonly delayMs?: number;
  /** Never answer (used to exercise `AbortController` timeouts). */
  readonly hang?: boolean;
}

/** One request as observed by the mock. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly authorization: string | null;
  readonly body: string | null;
}

/** Test double for the Remediations API. */
export interface ChaosMock {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  /** Queue answers; each request shifts one entry, the last entry repeats. */
  script(...steps: Scripted[]): void;
  /** Answer every request with the same step. */
  always(step: Scripted): void;
  reset(): void;
  stop(): void;
}

function toResponse(step: Scripted): Response {
  if (step.raw !== undefined) {
    return new Response(step.raw, { status: step.status, headers: step.headers });
  }
  if (step.body === undefined) {
    return new Response(null, { status: step.status, headers: step.headers });
  }
  return new Response(JSON.stringify(step.body), {
    status: step.status,
    headers: { "Content-Type": "application/json", ...step.headers },
  });
}

/** Start a chaos mock on an ephemeral localhost port. */
export async function startChaosMock(): Promise<ChaosMock> {
  const requests: RecordedRequest[] = [];
  let queue: Scripted[] = [{ status: 200, body: { value: [] } }];

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      requests.push({
        method: request.method,
        path: url.pathname,
        query,
        authorization: request.headers.get("authorization"),
        body: await request.text(),
      });
      const step = queue.length > 1 ? (queue.shift() as Scripted) : (queue[0] as Scripted);
      if (step.hang === true) {
        await new Promise<void>(() => {
          /* never resolves: the client must abort */
        });
      }
      if (step.delayMs !== undefined && step.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      return toResponse(step);
    },
  });

  const address = `http://127.0.0.1:${server.port}`;
  return {
    baseUrl: address,
    requests,
    script: (...steps: Scripted[]) => {
      queue = steps.length > 0 ? steps : [{ status: 200, body: {} }];
    },
    always: (step: Scripted) => {
      queue = [step];
    },
    reset: () => {
      requests.length = 0;
      queue = [{ status: 200, body: { value: [] } }];
    },
    stop: () => {
      server.stop(true);
    },
  };
}
