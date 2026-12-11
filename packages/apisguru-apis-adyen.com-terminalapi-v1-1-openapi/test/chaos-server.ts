/**
 * Stateful mock HTTP transport shared by the chaos suites.
 *
 * Every helper behaves like a real server that changes its answer per request:
 * the responder receives the recorded call and its index, so a test can script
 * a 429 -> 502 -> 200 sequence, hang a request, or return junk. Recording the
 * call also lets a test prove how many attempts the retry pipeline made, with
 * which headers, payload and abort signal.
 */
import type { JsonObject } from "../src/client";

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null;
}

export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function record(input: string | URL | Request, init?: RequestInit): RecordedCall {
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  return {
    url,
    method: init?.method ?? "GET",
    headers: new Headers(init?.headers),
    body: typeof init?.body === "string" ? init.body : undefined,
    signal: init?.signal ?? null,
  };
}

/** Transport backed by a per-request responder. */
export function mockServer(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const call = record(input, init);
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

/** Transport whose every request hangs until the request signal aborts. */
export function hanging(): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const call = record(input, init);
    calls.push(call);
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => {
        reject(new Error("aborted by signal"));
      };
      if (signal?.aborted === true) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail);
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

/** Transport that hangs the first request and then answers from `then`. */
export function hangOnce(then: () => Response): MockTransport {
  let hung = false;
  return mockServer((call) => {
    if (hung) {
      return then();
    }
    hung = true;
    return new Promise<Response>((_resolve, reject) => {
      const signal = call.signal;
      const fail = (): void => {
        reject(new Error("aborted by signal"));
      };
      if (signal?.aborted === true) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail);
    });
  });
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });
}

export function raw(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

export function empty(status = 204): Response {
  return new Response(null, { status });
}

export function retryAfter(seconds: number | string): Record<string, string> {
  return { "Retry-After": String(seconds) };
}

export const SUCCESS: JsonObject = { Response: { Result: "Success" } };

export function ok(): Response {
  return json(SUCCESS);
}

/**
 * Scripted responder: each call consumes the next step; the last step repeats.
 * Steps are factories when the same response must be produced more than once,
 * because a Response body can only be read once.
 */
export function sequence(...steps: Array<Response | (() => Response)>): Responder {
  let index = 0;
  return () => {
    const step = steps[Math.min(index, steps.length - 1)];
    index += 1;
    if (step === undefined) {
      return ok();
    }
    return typeof step === "function" ? step() : step;
  };
}
