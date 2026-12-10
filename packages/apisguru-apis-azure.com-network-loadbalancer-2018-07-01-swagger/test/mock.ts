/**
 * Shared mock HTTP harness for the SDK/MCP test suites.
 *
 * Records every request issued by the SDK and returns canned responses so the
 * Web Standards client (`fetch`/`URL`/`Headers`/`AbortController`) is exercised
 * without any network access.
 */
import type { FetchLike } from "../src/client";

export interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

export const SUB = "subid";
export const RG = "rg1";
export const LB = "lb";
export const BASE_LB = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}`;

export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
