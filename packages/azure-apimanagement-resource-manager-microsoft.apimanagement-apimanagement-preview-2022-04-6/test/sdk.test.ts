import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SKUS, SKUS_PATH, SKUS_TEMPLATE, SUB_ID } from "./fixtures";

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

const SKUS_PARAMS = { subscriptionId: SUB_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${SKUS_TEMPLATE}`]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ApiManagementSkus_List");
  });
});

describe("OrchidClient", () => {
  test("apiManagementSkusList hits the skus path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiManagementSkusList(SKUS_PARAMS);
    expect(result).toEqual(SKUS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SKUS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("resolves token providers lazily on every call", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.apiManagementSkusList(SKUS_PARAMS);
    await client.apiManagementSkusList(SKUS_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("honours an api-version override per call", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const client = new OrchidClient({ fetch });
    await client.apiManagementSkusList(SKUS_PARAMS, { apiVersion: "2023-01-01-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-01-01-preview");
  });

  test("interpolates and encodes the subscription id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.apiManagementSkusList({ subscriptionId: "sub id" });
    expect(calls[0]?.url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.ApiManagement/skus");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SKUS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiManagementSkusList(SKUS_PARAMS)).resolves.toEqual(SKUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiManagementSkusList(SKUS_PARAMS).catch((err: unknown) => err);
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
    await expect(client.apiManagementSkusList(SKUS_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiManagementSkusList(SKUS_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiManagementSkusList(SKUS_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiManagementSkusList(SKUS_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${SKUS_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_management_skus_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SKUS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_skus_list");
    if (!tool) {
      throw new Error("api_management_skus_list tool missing");
    }
    const result = await tool.handler(SKUS_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SKUS));
  });

  test("api_management_skus_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_management_skus_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_skus_list", SKUS_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
