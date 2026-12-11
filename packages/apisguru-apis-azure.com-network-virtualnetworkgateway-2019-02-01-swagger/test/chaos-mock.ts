/**
 * Stateful chaos mock HTTP server shared by the chaos test suites.
 *
 * A `ChaosScript` is a list of per-request behaviours: the server answers with
 * the scripted behaviour for request N, and the last behaviour repeats forever
 * once the script is exhausted. Every request is recorded so tests can assert
 * on retry counts, headers and bodies.
 */
import type { FetchLike } from "../src/client";

/** One scripted response. */
export type ChaosAction =
  | { readonly kind: "json"; readonly status: number; readonly body: unknown; readonly headers?: Record<string, string> }
  | { readonly kind: "text"; readonly status: number; readonly body: string; readonly headers?: Record<string, string> }
  | { readonly kind: "empty"; readonly status: number; readonly headers?: Record<string, string> }
  | { readonly kind: "hang" }
  | { readonly kind: "network-error"; readonly message: string };

/** A recorded request. */
export interface ChaosRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly at: number;
}

/** The mock and everything it observed. */
export interface ChaosServer {
  readonly fetch: FetchLike;
  readonly requests: ChaosRequest[];
  /** Number of requests received so far. */
  count(): number;
  /** Headers of the request at `index` (0-based). */
  header(index: number, name: string): string | null;
  /** Query value of the request at `index`. */
  query(index: number, name: string): string | null;
  /** Reset recorded requests and the script cursor. */
  reset(script: readonly ChaosAction[]): void;
}

/** Convenience constructors. */
export const ok = (body: unknown): ChaosAction => ({ kind: "json", status: 200, body });
export const status = (
  code: number,
  body: unknown = { error: `status ${code}` },
  headers: Record<string, string> = {}
): ChaosAction => ({ kind: "json", status: code, body, headers });
export const empty = (code = 204): ChaosAction => ({ kind: "empty", status: code });
export const raw = (body: string, code = 200): ChaosAction => ({ kind: "text", status: code, body });
export const hang = (): ChaosAction => ({ kind: "hang" });
export const networkError = (message = "socket hang up"): ChaosAction => ({ kind: "network-error", message });

function hangResponse(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (signal === null || signal === undefined) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

function toResponse(action: ChaosAction, init: RequestInit | undefined): Promise<Response> {
  switch (action.kind) {
    case "json":
      return Promise.resolve(
        new Response(JSON.stringify(action.body), {
          status: action.status,
          headers: { "Content-Type": "application/json", ...action.headers },
        })
      );
    case "text":
      return Promise.resolve(
        new Response(action.body, {
          status: action.status,
          headers: { "Content-Type": "application/json", ...action.headers },
        })
      );
    case "empty":
      return Promise.resolve(new Response(null, { status: action.status, headers: action.headers }));
    case "network-error":
      return Promise.reject(new Error(action.message));
    case "hang":
      return hangResponse(init?.signal);
  }
}

/** Create a stateful chaos mock server driven by a script of actions. */
export function createChaosServer(script: readonly ChaosAction[]): ChaosServer {
  const requests: ChaosRequest[] = [];
  let cursor = 0;
  let current: readonly ChaosAction[] = script;

  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
    });
    const index = Math.min(cursor, current.length - 1);
    cursor += 1;
    const action = current[index];
    if (action === undefined) {
      throw new Error("chaos script is empty");
    }
    return toResponse(action, init);
  };

  return {
    fetch: fetchImpl,
    requests,
    count: () => requests.length,
    header: (index, name) => requests[index]?.headers.get(name) ?? null,
    query: (index, name) => requests[index]?.url.searchParams.get(name) ?? null,
    reset: (next) => {
      requests.length = 0;
      cursor = 0;
      current = next;
    },
  };
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
