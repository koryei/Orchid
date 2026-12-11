import type { FetchLike } from "../src/client";

/** One scripted HTTP behaviour of the stateful mock. */
export interface Step {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  /** Never answer until the request is aborted (drives timeout tests). */
  readonly hang?: boolean;
  /** Delay before answering, in milliseconds. */
  readonly delayMs?: number;
}

/** A request captured by the mock. */
export interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Stateful mock server handle. */
export interface ScriptedMock {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

export type Script = (call: number, url: URL) => Step;

/** Build a `Response` for a scripted step, honouring the empty-body statuses. */
export function toResponse(step: Step): Response {
  const headers = new Headers(step.headers ?? {});
  if (step.status === 204 || step.status === 304) {
    return new Response(null, { status: step.status, headers });
  }
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return new Response(step.body ?? "", { status: step.status, headers });
}

/** JSON body step helper. */
export function jsonStep(value: unknown, status = 200, headers: Record<string, string> = {}): Step {
  return { status, body: JSON.stringify(value), headers };
}

/** Empty-body step helper (204, 200 with no payload). */
export function emptyStep(status = 204, headers: Record<string, string> = {}): Step {
  return { status, headers };
}

/** Raw-text step helper used for malformed payloads. */
export function rawStep(body: string, status = 200): Step {
  return { status, body };
}

/** A mock whose answer depends on the request number, and which records every call. */
export function scripted(script: readonly Step[] | Script): ScriptedMock {
  const calls: Recorded[] = [];
  const pick: Script = typeof script === "function" ? script : (call: number) => script[Math.min(call, script.length) - 1] ?? script[script.length - 1] ?? { status: 500 };
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = pick(calls.length, url);
    if (step.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    if (step.hang) {
      return await new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new Error("aborted before start"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new Error("aborted by signal")), { once: true });
      });
    }
    return toResponse(step);
  };
  return { fetch: fetchImpl, calls };
}

/** Resolve the rejection reason of a promise as an `Error`. */
export async function rejectionOf(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the call to reject");
}

/** Measure elapsed milliseconds of an async operation. */
export async function elapsed<T>(run: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await run();
  return { value, ms: performance.now() - started };
}
