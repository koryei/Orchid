import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SKUS, SKUS_PATH, SKUS_TEMPLATE, SUBSCRIPTION_PARAMS, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${SKUS_TEMPLATE}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ApiManagementSkus_List");
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("apiManagementSkusList hits the skus path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiManagementSkusList(SUBSCRIPTION_PARAMS);
    expect(result).toEqual(SKUS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SKUS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("interpolates and encodes the subscription path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.apiManagementSkusList({ subscriptionId: "sub with space" });
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub%20with%20space/providers/Microsoft.ApiManagement/skus"
    );
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const client = new OrchidClient({ fetch });
    await client.apiManagementSkusList({ subscriptionId: SUB_ID, apiVersion: "2020-06-01-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.apiManagementSkusList(SUBSCRIPTION_PARAMS);
    await client.apiManagementSkusList(SUBSCRIPTION_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(SKUS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiManagementSkusList(SUBSCRIPTION_PARAMS)).resolves.toEqual(SKUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiManagementSkusList(SUBSCRIPTION_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apiManagementSkusList(SUBSCRIPTION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiManagementSkusList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SKUS_TEMPLATE, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SKUS_TEMPLATE, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SKUS_TEMPLATE, {
      subscriptionId: SUB_ID,
    })).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SKUS));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.apiManagementSkusList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiManagementSkusList(SUBSCRIPTION_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${SKUS_TEMPLATE}`]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(["ApiManagementSkus_List"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_management_skus_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_skus_list");
    if (!tool) {
      throw new Error("api_management_skus_list tool missing");
    }
    const result = await tool.handler(SUBSCRIPTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SKUS));
    expect(calls[0]?.url.pathname).toBe(SKUS_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_management_skus_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_skus_list", SUBSCRIPTION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SKUS)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
