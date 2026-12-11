/**
 * Stateful, scripted chaos HTTP mock used by the chaos and OAuth race suites.
 *
 * Each request consumes the next step of the plan; the last step repeats so a
 * test can describe "429, then everything is healthy" in two entries.
 */
import type { FetchLike } from "../src/client";

/** One request observed by the mock. */
export interface RecordedCall {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly at: number;
}

/** One scripted response (or failure) of the chaos plan. */
export type ChaosStep =
  | {
      readonly kind: "json";
      readonly body: unknown;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "raw";
      readonly text: string;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "empty"; readonly status?: number }
  | { readonly kind: "hang" }
  | { readonly kind: "network"; readonly message?: string };

/** Scripted mock exposing the recorded traffic. */
export interface ChaosServer {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
}

/** An AbortError, matching what a real `fetch` rejects with. */
export function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

/** Build a scripted mock from a chaos plan. */
export function createChaosServer(steps: readonly ChaosStep[]): ChaosServer {
  if (steps.length === 0) {
    throw new Error("chaos plan needs at least one step");
  }
  const calls: RecordedCall[] = [];
  let index = 0;

  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: performance.now(),
    });
    const position = Math.min(index, steps.length - 1);
    index += 1;
    const step = steps[position];
    if (!step) {
      throw new Error("chaos plan exhausted");
    }
    switch (step.kind) {
      case "json":
        return new Response(JSON.stringify(step.body), {
          status: step.status ?? 200,
          headers: { "Content-Type": "application/json", ...step.headers },
        });
      case "raw":
        return new Response(step.text, { status: step.status ?? 200, headers: step.headers });
      case "empty":
        return new Response(null, { status: step.status ?? 204 });
      case "network":
        throw new Error(step.message ?? "network unreachable");
      case "hang":
        return await new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (!signal) {
            return;
          }
          if (signal.aborted) {
            reject(abortError());
            return;
          }
          signal.addEventListener("abort", () => reject(abortError()), { once: true });
        });
      default:
        throw new Error("unknown chaos step");
    }
  };

  return { fetch: fetchImpl, calls };
}

/** A plan that answers every request with the same JSON payload. */
export function steadyJson(body: unknown, status = 200): ChaosStep[] {
  return [{ kind: "json", body, status }];
}
