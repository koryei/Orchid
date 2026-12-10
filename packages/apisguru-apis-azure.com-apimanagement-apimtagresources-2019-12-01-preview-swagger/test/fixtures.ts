/**
 * Shared mock-HTTP fixtures used across the SDK/MCP test suites: recording and
 * hanging fetch mocks, JSON response helpers, and the sample TagResource
 * payload served by the mocks.
 */
import type { FetchLike, TagResourceListResult } from "../src/client";

/** One request captured by the mock transport. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

/** Build a recording fetch mock driven by `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** A fetch mock that records the requested URLs and answers with an empty page. */
export function okFetch(calls: string[]): FetchLike {
  return async (input) => {
    calls.push(String(input));
    return json({ value: [], nextLink: "" });
  };
}

/** A fetch mock that hangs until the request signal aborts, then rejects with `reason`. */
export function abortableFetch(reason: string): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error(reason)), { once: true });
    });
}

/** Build a JSON `Response`. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Fully resolved tagResources path for the sample subscription/resource group. */
export const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

/** OpenAPI path template of the tagResources collection. */
export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Sample paged TagResource list mirroring the OpenAPI example payload. */
export const SAMPLE_TAG_RESOURCES: TagResourceListResult = {
  nextLink: "",
  value: [
    {
      operation: {
        apiName: "Echo API",
        apiRevision: "1",
        description: "A demonstration of a POST call based on the echo backend above.",
        id: "/apis/echo-api/operations/create-resource",
        method: "POST",
        name: "Create resource",
        urlTemplate: "/resource",
      },
      tag: { id: "/tags/apitag123", name: "awesomeTag" },
    },
    {
      api: { apiRevision: "1", id: "/apis/echo-api", isCurrent: true, name: "Echo API", path: "echo" },
      tag: { id: "/tags/apitag123", name: "awesomeTag" },
    },
    {
      product: { approvalRequired: false, id: "/products/starter", name: "Starter", state: "published" },
      tag: { id: "/tags/apitag123", name: "awesomeTag" },
    },
  ],
};
