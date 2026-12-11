/**
 * Shared test fixtures and route-table helpers used by the SDK suites.
 */
import type { FetchLike } from "../src/client";

/** One outbound request captured by {@link mockFetch}. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

/** Capture every request a client issues and answer with `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Extract the `{name}` placeholders of an OpenAPI path template, in order. */
export function placeholders(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

/** Device-scoped path parameters reused across the suites. */
export const DEVICE_SCOPE = {
  subscriptionId: "4385cf00-2d3a-425a-832f-f4285b1c9dce",
  resourceGroupName: "GroupForEdgeAutomation",
  deviceName: "testedgedevice",
} as const;

/** Device-scoped parameters addressing one named child resource. */
export const NAMED_SCOPE = { ...DEVICE_SCOPE, name: "smbshare" } as const;
