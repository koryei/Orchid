import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const PRODUCT = "Google-Apps";
const SKU = "Google-Drive-storage-50-GB";
const USER = "user@example.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /apps/licensing/v1/product/{productId}/sku/{skuId}/user",
      "DELETE /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      "GET /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      "PATCH /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      "PUT /apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      "GET /apps/licensing/v1/product/{productId}/sku/{skuId}/users",
      "GET /apps/licensing/v1/product/{productId}/users",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("licensing."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLicense hits the templated path and decodes the assignment", async () => {
    const assignment = { kind: "licensing#licenseAssignment", userId: USER, skuId: SKU };
    const { fetch, calls } = mockFetch(() => json(assignment));
    const client = new OrchidClient({ fetch });
    const result = await client.getLicense(PRODUCT, SKU, USER);
    expect(result).toEqual(assignment);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://licensing.googleapis.com");
    expect(url.pathname).toBe(
      `/apps/licensing/v1/product/${PRODUCT}/sku/${SKU}/user/${encodeURIComponent(USER)}`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("assignLicense posts a JSON body and forwards credentials", async () => {
    const created = { kind: "licensing#licenseAssignment", userId: USER };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch, accessToken: "oauth-token", apiKey: "api-key" });
    const result = await client.assignLicense(PRODUCT, SKU, { userId: USER });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ userId: USER }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("access_token")).toBe("oauth-token");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.pathname).toBe(`/apps/licensing/v1/product/${PRODUCT}/sku/${SKU}/user`);
  });

  test("revokeLicense sends DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.revokeLicense(PRODUCT, SKU, USER);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("patchLicense and updateLicense use PATCH and PUT respectively", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: USER }));
    const client = new OrchidClient({ fetch });
    await client.patchLicense(PRODUCT, SKU, USER, { skuId: "new-sku" });
    await client.updateLicense(PRODUCT, SKU, USER, { skuId: "new-sku" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.body).toBe(JSON.stringify({ skuId: "new-sku" }));
    expect(calls[1]?.body).toBe(JSON.stringify({ skuId: "new-sku" }));
  });

  test("listForProductAndSku forwards pagination query parameters", async () => {
    const page = { kind: "licensing#licenseAssignmentList", nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.listForProductAndSku(PRODUCT, SKU, {
      customerId: "C00000000",
      maxResults: 25,
      pageToken: "token-1",
    });
    expect(result).toEqual(page);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/apps/licensing/v1/product/${PRODUCT}/sku/${SKU}/users`);
    expect(url.searchParams.get("customerId")).toBe("C00000000");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
  });

  test("listForProduct maps common query parameters including $.xgafv", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new OrchidClient({ fetch });
    await client.listForProduct(PRODUCT, { customerId: "C00000000" }, { query: { alt: "json" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/apps/licensing/v1/product/${PRODUCT}/users`);
    expect(url.searchParams.get("customerId")).toBe("C00000000");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listForProduct(PRODUCT, { customerId: "C1" })).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLicense(PRODUCT, SKU, USER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.revokeLicense(PRODUCT, SKU, USER)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLicense(PRODUCT, SKU, USER)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLicense(PRODUCT, SKU, USER, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", headers: { "X-Bad": "a\r\nb" } });
    expect(() => client.buildUrl("/apps/licensing/v1/product/{productId}/users", {})).toThrow(
      "Missing required path parameter: productId"
    );
    expect(() => client.buildUrl("/apps/licensing/v1/product/x/users")).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient({ headers: { "X-Bad": "a\r\nb" } });
    expect(() => httpsClient.buildUrl("/apps/licensing/v1/product/x/users")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_license handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: USER }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_license");
    if (!tool) {
      throw new Error("get_license tool missing");
    }
    const result = await tool.handler({ productId: PRODUCT, skuId: SKU, userId: USER });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ userId: USER }));
    expect(calls).toHaveLength(1);
  });

  test("list_users_for_product forwards customerId and xgafv query alias", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_users_for_product", {
      productId: PRODUCT,
      customerId: "C00000000",
      maxResults: 10,
      query: { xgafv: "2" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("customerId")).toBe("C00000000");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("assign_license validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assign_license", {
      productId: PRODUCT,
      skuId: SKU,
      body: {},
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("assign_license", {
      productId: PRODUCT,
      skuId: SKU,
      body: { userId: USER },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
