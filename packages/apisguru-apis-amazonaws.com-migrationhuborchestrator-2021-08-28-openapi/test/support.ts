/**
 * Shared helpers for the stateful chaos mock suites.
 *
 * Every helper is deterministic: the responder receives the recorded call and
 * its 0-based index, so a test can script an exact per-request state machine
 * (429 with Retry-After, 502/503/504 outages, hangs, malformed JSON, 204).
 */

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

/** Builds a scripted fetch implementation that records every call. */
export function mockFetch(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    const index = calls.length;
    calls.push(call);
    return responder(call, index);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** A JSON response with the given status and optional extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A plain-text error response. */
export function text(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** An empty response, as returned by the 204-style operations. */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/**
 * A fetch implementation that never settles until its signal aborts, which
 * models a hung server for timeout and cancellation tests.
 */
export function hangingFetch(): { fetch: typeof globalThis.fetch; calls: number } {
  const state = { calls: 0 };
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    state.calls += 1;
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => {
        reject(new Error("The operation was aborted"));
      };
      if (signal === undefined || signal === null) {
        return;
      }
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });
  };
  return {
    get calls(): number {
      return state.calls;
    },
    fetch: impl as typeof globalThis.fetch,
  };
}

/** Returns the recorded call at `index`, failing loudly when it is missing. */
export function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

/** A small real delay, used where a test must observe ordering. */
export function tick(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export const BASE = "https://migrationhub-orchestrator.us-east-1.amazonaws.com";
export const WORKFLOW = "wf-1234abcd";
export const STEP_GROUP = "sg-1234abcd";
export const STEP = "st-1234abcd";
export const ARN = "arn:aws:migrationhub-orchestrator:us-east-1:123456789012:workflow/wf-1234abcd";
