/**
 * Hostile-input probes and shared test doubles for the SDK/MCP suite.
 *
 * Provides an injectable `fetch` mock that records every outgoing request, a
 * JSON `Response` factory, sample payloads shaped like the Network Status API
 * contracts, and the SSRF/CRLF/path-traversal probe inputs used by the
 * red-team style assertions.
 */
import type { FetchLike, NetworkStatusContract, NetworkStatusContractByLocation } from "../src/client";

/** One recorded HTTP request issued through the mock fetch. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

/** Build a recording fetch implementation delegating responses to `handler`. */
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

/** Build a JSON response with an optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Path template shared by every operation of the service scope. */
export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Concrete service scope path used by the mock server. */
export const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

/** Hostile path inputs that must never escape the configured origin. */
export const HOSTILE_PATHS: readonly string[] = [
  "/../../evil.test/steal",
  "/%2e%2e/%2e%2e/evil.test/steal",
  "//evil.test/steal",
  "/\\evil.test/steal",
];

/** Header values that try to smuggle a second header through CRLF. */
export const CRLF_PAYLOADS: readonly string[] = [
  "value\r\nX-Evil: 1",
  "value\nX-Evil: 1",
  "value\r\n\r\nGET /steal HTTP/1.1",
];

/** Network status payload for a single location. */
export const SAMPLE_NETWORK_STATUS: NetworkStatusContract = {
  connectivityStatus: [
    {
      name: "apimgmtsttgzqxxxxxcrsc.blob.core.windows.net",
      status: "success",
      error: "",
      lastStatusChange: "2019-01-24T21:47:53.851895Z",
      lastUpdated: "2019-12-18T12:04:43.6997938Z",
      resourceType: "BlobStorage",
      isOptional: false,
    },
    {
      name: "https://prod3.metrics.nsatc.net:1886/RecoveryService",
      status: "failure",
      error: "Failed to connect to https://prod3.metrics.nsatc.net:1886/RecoveryService",
      lastStatusChange: "2019-01-24T22:00:04.2450462Z",
      lastUpdated: "2019-12-18T12:04:30.1214083Z",
      resourceType: "Metrics",
      isOptional: true,
    },
    {
      name: "Scm",
      status: "initializing",
      lastStatusChange: "2019-12-18T11:24:48.4795085Z",
      lastUpdated: "2019-12-18T12:04:58.4815899Z",
      resourceType: "Scm",
      isOptional: false,
    },
  ],
  dnsServers: ["100.78.90.70"],
};

/** Network status payload grouped by location. */
export const SAMPLE_BY_LOCATION: readonly NetworkStatusContractByLocation[] = [
  { location: "West Europe", networkStatus: SAMPLE_NETWORK_STATUS },
];
