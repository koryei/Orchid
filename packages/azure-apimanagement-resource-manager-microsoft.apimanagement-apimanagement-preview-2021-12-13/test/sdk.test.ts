import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOCATION_NAME,
  LOCATION_NETWORK_PATH,
  LOCATION_NETWORK_TEMPLATE,
  NETWORK_STATUS,
  NETWORK_STATUS_BY_LOCATION,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SERVICE_NETWORK_PATH,
  SERVICE_NETWORK_TEMPLATE,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url, method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const LOCATION_PARAMS = { ...SERVICE_PARAMS, locationName: LOCATION_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_NETWORK_TEMPLATE}`,
      `GET ${LOCATION_NETWORK_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("networkStatusListByService hits the service network status path with auth", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_STATUS_BY_LOCATION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.networkStatusListByService(SERVICE_PARAMS);
    expect(result).toEqual(NETWORK_STATUS_BY_LOCATION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SERVICE_NETWORK_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("networkStatusListByLocation interpolates the location and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_STATUS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.networkStatusListByLocation(LOCATION_PARAMS);
    expect(result.dnsServers).toEqual(["10.0.0.4", "168.63.129.16"]);
    expect(calls[0]?.url.pathname).toBe(LOCATION_NETWORK_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("honours an api-version override and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK_STATUS));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.networkStatusListByLocation(
      { ...LOCATION_PARAMS, resourceGroupName: "rg name", locationName: "eastus" },
      { apiVersion: "2022-01-01-preview" }
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-01-01-preview");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/locations/eastus/networkstatus`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(NETWORK_STATUS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkStatusListByLocation(LOCATION_PARAMS)).resolves.toEqual(NETWORK_STATUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkStatusListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkStatusListByService(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response and accepts 204 No Content", async () => {
    const malformed = new OrchidClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(malformed.networkStatusListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");

    const empty = new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 204 })).fetch });
    await expect(empty.networkStatusListByService(SERVICE_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/{subscriptionId}", {
        subscriptionId: SUB_ID,
      })
    ).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.networkStatusListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );

    const injectable = new OrchidClient({
      fetch: mockFetch(() => json(NETWORK_STATUS)).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injectable.networkStatusListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${SERVICE_NETWORK_TEMPLATE}`, `GET ${LOCATION_NETWORK_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(NETWORK_STATUS_BY_LOCATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NETWORK_STATUS_BY_LOCATION));
  });

  test("network_status_list_by_location validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_status_list_by_location", { ...LOCATION_PARAMS, locationName: "west eu!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_status_list_by_location", LOCATION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NETWORK_STATUS)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
