import type { FetchLike } from "../../src/client";

/** One scripted response for the stateful mock. */
export interface Step {
  /** HTTP status to answer with. */
  readonly status: number;
  /** JSON body (string bodies are sent verbatim). */
  readonly body?: unknown;
  /** Extra response headers, for example `Retry-After`. */
  readonly headers?: Record<string, string>;
  /** Delay in milliseconds before answering. */
  readonly delayMs?: number;
  /** Send no body at all (204 style). */
  readonly empty?: boolean;
}

/** Recorded request observed by the mock server. */
export interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  readonly at: number;
}

const OK: Step = { status: 200, body: {} };

function toResponse(step: Step): Response {
  const headers = new Headers({ "Content-Type": "application/json", ...step.headers });
  if (step.empty || step.status === 204 || step.status === 304) {
    return new Response(null, { status: step.status, headers });
  }
  const payload = typeof step.body === "string" ? step.body : JSON.stringify(step.body ?? {});
  return new Response(payload, { status: step.status, headers });
}

/**
 * Stateful in-process mock: serves a scripted sequence, then repeats the last
 * step forever, and honours AbortController signals while delaying.
 */
export function chaosFetch(steps: readonly Step[]): {
  fetch: FetchLike;
  calls: Recorded[];
  remaining: () => number;
} {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      at: Date.now(),
    });
    const step = steps[Math.min(index, steps.length - 1)] ?? OK;
    index += 1;
    if (step.delayMs && step.delayMs > 0) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = (): void => {
          init?.signal?.removeEventListener("abort", onAbort);
        };
        const onAbort = (): void => {
          clearTimeout(timer);
          cleanup();
          reject(new Error("aborted"));
        };
        const timer = setTimeout(() => {
          cleanup();
          resolve();
        }, step.delayMs);
        if (init?.signal?.aborted) {
          onAbort();
          return;
        }
        init?.signal?.addEventListener("abort", onAbort, { once: true });
      });
    }
    return toResponse(step);
  };
  return {
    fetch: fetchImpl,
    calls,
    remaining: () => Math.max(0, steps.length - index),
  };
}

/** Transport that fails `failures` times with a network error, then succeeds. */
export function flakyNetwork(failures: number, error: Error = new Error("ECONNRESET")): FetchLike {
  let seen = 0;
  return async () => {
    seen += 1;
    if (seen <= failures) {
      throw error;
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}
