/**
 * Shared test fixtures: a recording fetch mock, JSON response builders and the
 * canonical ARNs used across the SDK, MCP and chaos suites.
 */

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

export interface MockFetch {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

/** Builds a fetch implementation that records every call and delegates to `responder`. */
export function mockFetch(responder: Responder): MockFetch {
  const calls: RecordedCall[] = [];
  const impl = async (
    input: string | URL | Request,
    init?: RequestInit
  ): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** A JSON response with the AWS JSON 1.1 content type. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

/** A response with a raw (possibly malformed) body. */
export function raw(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

/** A 204 No Content response, as returned by delete-style operations. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** Returns the recorded call at `index`, failing loudly when it is missing. */
export function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

export const BASE = "https://globalaccelerator.us-east-1.amazonaws.com";

export const ACCELERATOR_ARN =
  "arn:aws:globalaccelerator::123456789012:accelerator/1234abcd-abcd-1234-abcd-1234abcdefgh";

export const CUSTOM_ROUTING_ACCELERATOR_ARN =
  "arn:aws:globalaccelerator::123456789012:accelerator/5678efgh-efgh-5678-efgh-5678ijklmnop";

export const LISTENER_ARN = `${ACCELERATOR_ARN}/listener/0123qwxe`;

export const ENDPOINT_GROUP_ARN = `${LISTENER_ARN}/endpoint-group/0123asdf`;
