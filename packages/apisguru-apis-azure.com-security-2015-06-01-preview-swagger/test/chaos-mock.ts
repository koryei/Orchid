/**
 * Stateful chaos mock helpers shared by the chaos suite.
 *
 * A single in-process server keeps per-request state, so a test can describe a
 * scenario ("429 twice, then a hang") and the client sees exactly that
 * sequence, including the headers of every attempt it made.
 */
import type { FetchLike } from "../src/client";

/** One attempt recorded by the mock. */
export interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** What the mock should do for one request. */
export type Behaviour =
  | { readonly kind: "json"; readonly body: unknown; readonly status?: number; readonly headers?: Record<string, string> }
  | { readonly kind: "text"; readonly body: string; readonly status?: number; readonly headers?: Record<string, string> }
  | { readonly kind: "empty"; readonly status: number; readonly headers?: Record<string, string> }
  | { readonly kind: "hang"; readonly ms?: number }
  | { readonly kind: "throw"; readonly error: Error };

/** Pick the behaviour for the n-th request (1-based). */
export type Script = (call: number, url: URL, init: RequestInit | undefined) => Behaviour;

/** A stateful mock transport plus everything it observed. */
export interface Mock {
  readonly fetch: FetchLike;
  readonly calls: Call[];
  /** Number of requests handled so far. */
  count(): number;
}

function toResponse(behaviour: Behaviour, signal: AbortSignal | null | undefined): Promise<Response> {
  switch (behaviour.kind) {
    case "json":
      return Promise.resolve(
        new Response(JSON.stringify(behaviour.body), {
          status: behaviour.status ?? 200,
          headers: { "Content-Type": "application/json", ...behaviour.headers },
        })
      );
    case "text":
      return Promise.resolve(
        new Response(behaviour.body, {
          status: behaviour.status ?? 200,
          headers: { "Content-Type": "application/json", ...behaviour.headers },
        })
      );
    case "empty":
      return Promise.resolve(new Response(null, { status: behaviour.status, headers: behaviour.headers }));
    case "throw":
      return Promise.reject(behaviour.error);
    case "hang":
      return new Promise<Response>((_resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error("mock hang finished without an abort"));
        }, behaviour.ms ?? 5_000);
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new Error("The operation was aborted."));
          },
          { once: true }
        );
      });
  }
}

/** Create a mock whose behaviour is fully driven by `script`. */
export function createMock(script: Script): Mock {
  const calls: Call[] = [];
  const fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const behaviour = script(calls.length, url, init);
    return toResponse(behaviour, init?.signal);
  };
  return { fetch, calls, count: () => calls.length };
}

/** Always answer with the same behaviour. */
export function always(behaviour: Behaviour): Script {
  return () => behaviour;
}

/** Play the given behaviours in order, repeating the last one forever. */
export function sequence(...behaviours: Behaviour[]): Script {
  return (call) => behaviours[Math.min(call, behaviours.length) - 1] ?? { kind: "empty", status: 204 };
}

/** JSON helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Behaviour {
  return { kind: "json", body, status, headers };
}

/** Resolve after `ms` milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
