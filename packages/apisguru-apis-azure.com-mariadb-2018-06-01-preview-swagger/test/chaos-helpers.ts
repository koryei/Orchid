import type { FetchLike } from "../src/client";

/** One recorded outgoing request. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** One scripted response, computed from the request. */
export type Step = (url: URL, init: RequestInit | undefined) => Response | Promise<Response>;

/** Scripted transport whose behaviour changes per request. */
export interface Scripted {
  fetch: FetchLike;
  calls: Recorded[];
}

/** Build a fetch that plays back a queue of scripted responses. */
export function scriptedFetch(steps: readonly Step[]): Scripted {
  const queue = [...steps];
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = queue.shift();
    if (step === undefined) {
      throw new Error("unexpected extra HTTP request");
    }
    return step(url, init);
  };
  return { fetch: fetchImpl, calls };
}

/** A JSON response step. */
export function reply(body: unknown, status = 200, headers: Record<string, string> = {}): Step {
  return () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
}

/** A raw text response step. */
export function raw(text: string, status = 200): Step {
  return () => new Response(text, { status, headers: { "Content-Type": "application/json" } });
}

/** A body-less response step. */
export function emptyResponse(status: number): Step {
  return () => new Response(null, { status });
}

/** A step that throws like a broken socket. */
export function networkError(message: string): Step {
  return () => {
    throw new Error(message);
  };
}

/** A step that never answers until the client aborts the request. */
export function hang(): Step {
  return (_url, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error("missing abort signal"));
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted mid-flight"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted mid-flight")), {
        once: true,
      });
    });
}
