/**
 * Stateful chaos mock used by the chaos and OAuth refresh race suites.
 *
 * Two interchangeable transports are provided:
 * - {@link SteeringServer} is a real `Bun.serve` HTTP server whose reply changes
 *   per request (the last scripted step repeats forever);
 * - {@link scriptedFetch} is an injected `FetchLike` with the same scripting
 *   semantics for cases that must never touch a socket (hangs, aborts).
 */
import type { FetchLike } from "../src/client";

/** One scripted HTTP reply served by a chaos transport. */
export interface ScriptedStep {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly delayMs?: number;
}

/** One request captured by a chaos transport. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** A fetch implementation plus everything it recorded. */
export interface ScriptedTransport {
  readonly fetch: FetchLike;
  readonly calls: RecordedRequest[];
}

/** JSON reply step. */
export function jsonStep(
  body: unknown,
  status = 200,
  headers: Readonly<Record<string, string>> = {}
): ScriptedStep {
  return {
    status,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  };
}

/** Empty reply step (204 by default), used for header-only operations. */
export function emptyStep(
  status = 204,
  headers: Readonly<Record<string, string>> = {}
): ScriptedStep {
  return { status, headers };
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Sleep that rejects as soon as the signal aborts. */
export function delay(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    function onAbort(): void {
      clearTimeout(timer);
      reject(abortError());
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function record(
  calls: RecordedRequest[],
  input: string | URL | Request,
  init?: RequestInit
): void {
  const url = new URL(input instanceof Request ? input.url : String(input));
  calls.push({
    method: init?.method ?? "GET",
    path: url.pathname,
    search: url.search,
    headers: new Headers(init?.headers),
    body: typeof init?.body === "string" ? init.body : undefined,
  });
}

/** Injected fetch that replays a scripted sequence, repeating the last step. */
export function scriptedFetch(steps: readonly ScriptedStep[]): ScriptedTransport {
  if (steps.length === 0) {
    throw new Error("scriptedFetch needs at least one step");
  }
  const calls: RecordedRequest[] = [];
  let cursor = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    record(calls, input, init);
    const step = steps[Math.min(cursor, steps.length - 1)];
    cursor += 1;
    if (step === undefined) {
      throw new Error("scripted fetch ran out of steps");
    }
    if (step.delayMs !== undefined) {
      await delay(step.delayMs, init?.signal);
    }
    return new Response(step.body ?? null, {
      status: step.status,
      headers: { ...step.headers },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Injected fetch that never answers until the request signal aborts. */
export function hangingFetch(): ScriptedTransport {
  const calls: RecordedRequest[] = [];
  const fetchImpl: FetchLike = (input, init) => {
    record(calls, input, init);
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === undefined || signal === null) {
        reject(new Error("hanging fetch requires an abort signal"));
        return;
      }
      if (signal.aborted) {
        reject(abortError());
        return;
      }
      signal.addEventListener("abort", () => reject(abortError()), { once: true });
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Real HTTP chaos server backed by `Bun.serve`. */
export class ChaosServer {
  readonly requests: RecordedRequest[] = [];
  readonly baseUrl: string;
  private readonly steps: readonly ScriptedStep[];
  private cursor = 0;
  private readonly close: () => void;

  constructor(steps: readonly ScriptedStep[]) {
    if (steps.length === 0) {
      throw new Error("ChaosServer needs at least one step");
    }
    this.steps = steps;
    const handle = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (request) => {
        const url = new URL(request.url);
        const body =
          request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
        this.requests.push({
          method: request.method,
          path: url.pathname,
          search: url.search,
          headers: request.headers,
          body,
        });
        const step = this.steps[Math.min(this.cursor, this.steps.length - 1)];
        this.cursor += 1;
        if (step === undefined) {
          return new Response(null, { status: 500 });
        }
        if (step.delayMs !== undefined) {
          await new Promise<void>((resolve) => {
            setTimeout(resolve, step.delayMs);
          });
        }
        return new Response(step.body ?? null, {
          status: step.status,
          headers: { ...step.headers },
        });
      },
    });
    this.baseUrl = `http://127.0.0.1:${handle.port}`;
    this.close = () => {
      handle.stop(true);
    };
  }

  /** Number of requests served so far. */
  get hits(): number {
    return this.requests.length;
  }

  stop(): void {
    this.close();
  }
}

const running: ChaosServer[] = [];

/** Start a chaos server and register it for teardown. */
export function startChaosServer(steps: readonly ScriptedStep[]): ChaosServer {
  const server = new ChaosServer(steps);
  running.push(server);
  return server;
}

/** Stop every chaos server started by the current test. */
export function stopChaosServers(): void {
  while (running.length > 0) {
    running.pop()?.stop();
  }
}
