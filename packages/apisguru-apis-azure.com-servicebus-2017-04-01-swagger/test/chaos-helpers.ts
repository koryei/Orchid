import type { FetchLike } from "../src/client";

/** One recorded fetch invocation. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  readonly signal: AbortSignal | null;
}

/** Mock fetch plus captured calls and injected sleep durations. */
export interface Harness {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
  readonly sleeps: number[];
  readonly sleep: (ms: number) => Promise<void>;
}

/** Build a mock fetch that records every call and a fake sleep that records delays. */
export function harness(
  handler: (call: number, recorded: Recorded) => Response | Promise<Response>
): Harness {
  const calls: Recorded[] = [];
  const sleeps: number[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const recorded: Recorded = {
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? null,
    };
    calls.push(recorded);
    return handler(calls.length, recorded);
  };
  const sleep = async (ms: number): Promise<void> => {
    sleeps.push(ms);
  };
  return { fetch: fetchImpl, calls, sleeps, sleep };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Raw text response helper. */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Fetch that never settles until its abort signal fires. */
export function pendingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      const fail = (): void => {
        const error = new Error("The operation was aborted.");
        error.name = "AbortError";
        reject(error);
      };
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });
}

/** Promise with externally reachable settlement hooks. */
export interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
}

/** Create a manually settled promise. */
export function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Flush pending microtasks and timers. */
export function tick(ms = 0): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Namespace-scoped parameters shared by most operations. */
export const NS_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  namespaceName: "ns-one",
};
