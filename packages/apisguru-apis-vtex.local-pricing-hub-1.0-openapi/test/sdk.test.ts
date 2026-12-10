import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PricingHubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GetPricesRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const pricesBody: GetPricesRequest = {
  items: [
    {
      index: 0,
      skuId: "13",
      quantity: 1,
      brandId: "2000000",
      sellerId: "1",
      priceTableIds: [],
      categoriesIds: ["1"],
    },
  ],
  salesChannel: "1",
  email: "customer@email.com",
};

const pricesResponse = {
  items: [
    {
      costPrice: 750,
      index: 0,
      listPrice: 2500,
      price: 1875,
      priceTable: "1",
      priceValidUntil: "2022-03-24T14:57:19Z",
      skuId: "14",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /api/pricing-hub/prices",
      "PUT /config",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("PricingHubClient", () => {
  test("getPrices posts JSON to /api/pricing-hub/prices with auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(pricesResponse));
    const client = new PricingHubClient({ fetch, appKey: "key", appToken: "token" });
    const result = await client.getPrices(pricesBody, { accountName: "apiexamples" });

    expect(result).toEqual(pricesResponse);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/api/pricing-hub/prices");
    expect(url.searchParams.get("accountName")).toBe("apiexamples");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(call?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(pricesBody);
  });

  test("configExternalPriceSource puts to /config with the an query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.configExternalPriceSource(
      { appName: "apiexamples_app_name", active: true },
      { account: "apiexamples" }
    );

    expect(result).toEqual({ status: 200, ok: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/config");
    expect(url.searchParams.get("an")).toBe("apiexamples");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      appName: "apiexamples_app_name",
      active: true,
    });
  });

  test("per-call credentials override client credentials", async () => {
    const { fetch, calls } = mockFetch(() => json(pricesResponse));
    const client = new PricingHubClient({ fetch, appKey: "client-key", appToken: "client-token" });
    await client.getPrices(pricesBody, {
      accountName: "other",
      appKey: "call-key",
      appToken: "call-token",
    });
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("call-key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("call-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(pricesResponse)
    );
    const client = new PricingHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPrices(pricesBody, { accountName: "a" })).resolves.toEqual(pricesResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new PricingHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .configExternalPriceSource({ appName: "app" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new PricingHubClient({ fetch, maxRetries: 3 });
    await expect(client.getPrices(pricesBody, { accountName: "a" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PricingHubClient({ fetch, maxRetries: 0 });
    await expect(client.configExternalPriceSource({ appName: "app" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PricingHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getPrices(pricesBody, { accountName: "a" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new PricingHubClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/config")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new PricingHubClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.configExternalPriceSource({ appName: "app" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /api/pricing-hub/prices",
      "PUT /config",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_prices handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(pricesResponse));
    const tools = createMcpTools(new PricingHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_prices");
    if (!tool) {
      throw new Error("get_prices tool missing");
    }
    const result = await tool.handler({ accountName: "apiexamples", body: pricesBody });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(pricesResponse);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("accountName")).toBe("apiexamples");
  });

  test("config tool reports HTTP failures and validates input", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PricingHubClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("config_external_price_source", {
      body: { appName: "" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("config_external_price_source", {
      an: "apiexamples",
      body: { appName: "apiexamples_app_name" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("config tool succeeds through the server", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new PricingHubClient({ fetch }));
    const result = await server.callTool("config_external_price_source", {
      body: { appName: "apiexamples_app_name", active: false },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200, ok: true });
    expect(server.listTools()).toHaveLength(2);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new PricingHubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
