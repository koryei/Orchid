import type { FetchLike } from "../src/client";

/** One recorded outbound request. */
export interface ChaosCall {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** One scripted mock response. */
export interface Step {
  readonly status?: number;
  readonly body?: unknown;
  readonly raw?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
  readonly hang?: boolean;
  readonly empty?: boolean;
  readonly brokenStream?: boolean;
  readonly networkError?: string;
}

/** Decide the next mock behaviour from the recorded call. */
export type ChaosHandler = (call: ChaosCall, index: number) => Step | undefined;

/** A controllable mock transport plus everything it recorded. */
export interface Chaos {
  readonly fetch: FetchLike;
  readonly calls: ChaosCall[];
}

function buildResponse(step: Step, signal: AbortSignal | null | undefined): Response | Promise<Response> {
  if (step.hang) {
    return new Promise<Response>((_resolve, reject) => {
      const onAbort = (): void => reject(new Error("aborted by client"));
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
  const status = step.status ?? 200;
  const headers = new Headers({ "Content-Type": "application/json", ...(step.headers ?? {}) });
  if (step.brokenStream) {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value": [1, 2'));
        controller.error(new Error("truncated stream"));
      },
    });
    return new Response(stream, { status, headers });
  }
  if (status === 204 || step.empty === true) {
    return new Response(null, { status, headers });
  }
  const payload = step.raw ?? (step.body === undefined ? null : JSON.stringify(step.body));
  return new Response(payload, { status, headers });
}

/**
 * Build a stateful mock transport.
 *
 * Pass a static list of steps to script a fixed sequence, or a handler that
 * can read and mutate its own closure state for genuinely stateful behaviour.
 */
export function createChaos(source: ChaosHandler | readonly Step[]): Chaos {
  const calls: ChaosCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: ChaosCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    const index = calls.length - 1;
    const step = typeof source === "function" ? source(call, index) : source[index];
    if (!step) {
      throw new Error(`Unexpected request ${index + 1}: ${call.method} ${url.pathname}`);
    }
    if (step.delayMs !== undefined) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    if (step.networkError !== undefined) {
      throw new TypeError(step.networkError);
    }
    return buildResponse(step, init?.signal);
  };
  return { fetch: fetchImpl, calls };
}
