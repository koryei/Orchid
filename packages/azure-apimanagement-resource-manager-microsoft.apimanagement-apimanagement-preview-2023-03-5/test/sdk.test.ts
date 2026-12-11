import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, skuSchema, skusResultSchema } from "../src/mcp";
import { PREMIUM_SKU, SKU, SKUS_PAGE, SKUS_PAGE_2, SKUS_PATH, SKUS_TEMPLATE, SUB_ID } from "./fixtures";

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
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${SKUS_TEMPLATE}`]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["ApiManagementSkus_List"]);
  });
});

describe("OrchidClient", () => {
  test("apiManagementSkusList hits the skus collection with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiManagementSkusList({ subscriptionId: SUB_ID });
    expect(result).toEqual(SKUS_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SKUS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("honours the api-version override from client options and call options", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS_PAGE));
    await createClient({ fetch, apiVersion: "custom-version" }).apiManagementSkusList({ subscriptionId: SUB_ID });
    await new OrchidClient({ fetch }).apiManagementSkusList(
      { subscriptionId: SUB_ID },
      { apiVersion: "per-call-version" }
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("custom-version");
    expect(calls[1]?.url.searchParams.get("api-version")).toBe("per-call-version");
  });

  test("apiManagementSkusListAll follows nextLink pagination", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? SKUS_PAGE : SKUS_PAGE_2));
    const all = await new OrchidClient({ fetch }).apiManagementSkusListAll({ subscriptionId: SUB_ID });
    expect(all).toEqual([SKU, PREMIUM_SKU, ...SKUS_PAGE_2.value]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url.searchParams.get("$skiptoken")).toBe("page2");
  });

  test("rejects a nextLink pointing at a foreign origin", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.example.com/subscriptions" }));
    await expect(new OrchidClient({ fetch }).apiManagementSkusListAll({ subscriptionId: SUB_ID })).rejects.toThrow(
      "URL origin mismatch"
    );
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.apiManagementSkusList({ subscriptionId: SUB_ID });
    await client.apiManagementSkusList({ subscriptionId: SUB_ID });
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(SKUS_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiManagementSkusList({ subscriptionId: SUB_ID })).resolves.toEqual(SKUS_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiManagementSkusList({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apiManagementSkusList({ subscriptionId: SUB_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new OrchidClient({ fetch, maxRetries: 0 }).apiManagementSkusList({ subscriptionId: SUB_ID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SKUS_TEMPLATE, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SKUS_TEMPLATE, { subscriptionId: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SKUS_TEMPLATE, {})).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/skus", {})).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(SKUS_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.apiManagementSkusList({ subscriptionId: SUB_ID })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.apiManagementSkusList({ subscriptionId: SUB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes a tool per OpenAPI operation with a strict Zod schema", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("api_management_skus_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SKUS_PAGE));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "api_management_skus_list"
    );
    if (!tool) {
      throw new Error("api_management_skus_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SKUS_PAGE));
    expect(calls[0]?.url.pathname).toBe(SKUS_PATH);
  });

  test("api_management_skus_list_all paginates and filters by tier", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? SKUS_PAGE : SKUS_PAGE_2));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_skus_list_all", { subscriptionId: SUB_ID, tier: "Premium" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([PREMIUM_SKU] as unknown as Record<string, unknown>);
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_management_skus_list", { subscriptionId: "bad id!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_skus_list", { subscriptionId: SUB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-5"
    );
  });

  test("component Zod schemas accept the documented SKU payload", () => {
    expect(skuSchema.safeParse(SKU).success).toBe(true);
    expect(skusResultSchema.safeParse(SKUS_PAGE).success).toBe(true);
    expect(skuSchema.safeParse({ capacity: { scaleType: "Bogus" } }).success).toBe(false);
    expect(skusResultSchema.safeParse({ nextLink: "x" }).success).toBe(false);
  });
});
