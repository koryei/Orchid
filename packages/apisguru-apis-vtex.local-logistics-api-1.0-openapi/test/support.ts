/**
 * Shared chaos-test support: a stateful mock HTTP endpoint whose behaviour
 * changes per request, plus recording helpers.
 */
export interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
  at: number;
}

export type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

export interface Mock {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
}

/** Wrap a responder into a `fetch`-compatible function that records calls. */
export function mockFetch(responder: Responder): Mock {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

/** A `fetch` that never resolves until the request is aborted. */
export function hangingFetch(): typeof globalThis.fetch {
  return ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("Aborted", "AbortError"));
      });
    })) as typeof globalThis.fetch;
}

export type Phase =
  | { kind: "ok"; body: unknown }
  | { kind: "status"; status: number; headers?: Record<string, string>; body?: string }
  | { kind: "hang" }
  | { kind: "malformed"; text: string }
  | { kind: "empty"; status: number }
  | { kind: "truncated"; text: string };

/**
 * A stateful mock endpoint: the first requests follow a scripted list of
 * phases, then it settles on a steady phase, exactly like a flaky upstream.
 */
export class StatefulMock {
  private readonly script: Phase[];
  private readonly steady: Phase;
  readonly calls: Recorded[];
  readonly fetch: typeof globalThis.fetch;

  constructor(script: Phase[], steady: Phase = { kind: "ok", body: { steady: true } }) {
    this.script = [...script];
    this.steady = steady;
    this.calls = [];
    this.fetch = mockFetch((req, call) => {
      const phase = this.script[call - 1] ?? this.steady;
      return this.respond(phase, req, call);
    }).fetch;
  }

  /** Number of requests served so far. */
  get count(): number {
    return this.calls.length;
  }

  private respond(phase: Phase, req: Recorded, call: number): Response | Promise<Response> {
    this.calls.push(req);
    switch (phase.kind) {
      case "ok":
        return jsonResponse(phase.body);
      case "status":
        return new Response(phase.body ?? "", { status: phase.status, headers: phase.headers });
      case "malformed":
        return new Response(phase.text, { status: 200, headers: { "Content-Type": "application/json" } });
      case "empty":
        return new Response(null, { status: phase.status });
      case "truncated":
        return new Response(phase.text, { status: 200, headers: { "Content-Type": "application/json" } });
      case "hang": {
        void call;
        return new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new DOMException("Aborted", "AbortError")), 5);
        });
      }
      default:
        return jsonResponse({});
    }
  }
}

export const base = "http://logistics.example.test";

export async function failure(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => new Error("expected the call to fail"),
    (err: unknown) => err as Error,
  );
}
