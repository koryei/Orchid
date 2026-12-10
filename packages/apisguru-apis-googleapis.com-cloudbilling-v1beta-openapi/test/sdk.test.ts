import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudBillingClient,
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
    calls.push({
      url: url.toString(),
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

const skuGroups = { skuGroups: [{ name: "skuGroups/abc", displayName: "A2 VMs" }], nextPageToken: "t1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1beta/skuGroups",
      "POST /v1beta/{billingAccount}:estimateCostScenario",
      "GET /v1beta/{name}",
      "GET /v1beta/{parent}/prices",
      "GET /v1beta/{parent}/services",
      "GET /v1beta/{parent}/skuGroups",
      "GET /v1beta/{parent}/skus",
      "POST /v1beta:estimateCostScenario",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("cloudbilling."))).toBe(true);
  });
});

describe("CloudBillingClient", () => {
  test("listSkuGroups hits /v1beta/skuGroups with pagination query", async () => {
    const { fetch, calls } = mockFetch(() => json(skuGroups));
    const client = new CloudBillingClient({ fetch });
    const result = await client.listSkuGroups({ pageSize: 25, pageToken: "abc" });
    expect(result.skuGroups?.[0]?.name).toBe("skuGroups/abc");
    expect(result.nextPageToken).toBe("t1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudbilling.googleapis.com");
    expect(url.pathname).toBe("/v1beta/skuGroups");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("estimateCostScenarioForBillingAccount posts JSON to the billing account path", async () => {
    const { fetch, calls } = mockFetch(() => json({ costEstimationResult: { currencyCode: "USD" } }));
    const client = createClient({ fetch });
    const result = await client.estimateCostScenarioForBillingAccount(
      "billingAccounts/012345-567890-ABCDEF",
      { workloads: [{ name: "w1" }] }
    );
    expect(result.costEstimationResult?.currencyCode).toBe("USD");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ workloads: [{ name: "w1" }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta/billingAccounts/012345-567890-ABCDEF:estimateCostScenario"
    );
  });

  test("getSkuPrice keeps slashes inside the name path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "skus/AA95-CD31-42FE/price" }));
    const client = new CloudBillingClient({ fetch });
    const price = await client.getSkuPrice("skus/AA95-CD31-42FE/price", { currencyCode: "EUR" });
    expect(price.name).toBe("skus/AA95-CD31-42FE/price");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/skus/AA95-CD31-42FE/price");
    expect(url.searchParams.get("currencyCode")).toBe("EUR");
  });

  test("listPrices, listBillingAccountServices, listBillingAccountSkuGroups and listSkuGroupSkus resolve their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudBillingClient({ fetch });
    await client.listPrices("skus/-", { pageSize: 5 });
    await client.listBillingAccountServices("billingAccounts/ABC");
    await client.listBillingAccountSkuGroups("billingAccounts/ABC", { pageToken: "p" });
    await client.listSkuGroupSkus("skuGroups/xyz");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1beta/skus/-/prices",
      "/v1beta/billingAccounts/ABC/services",
      "/v1beta/billingAccounts/ABC/skuGroups",
      "/v1beta/skuGroups/xyz/skus",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("pageToken")).toBe("p");
  });

  test("estimateCostScenario posts to the root v1beta action", async () => {
    const { fetch, calls } = mockFetch(() => json({ costEstimationResult: {} }));
    const client = new CloudBillingClient({ fetch, baseUrl: "https://example.test/" });
    await client.estimateCostScenario({ workloads: [] }, { prettyPrint: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1beta:estimateCostScenario");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("maps camelCase common query params to their wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudBillingClient({ fetch });
    await client.listSkuGroups({ xgafv: "2", accessToken: "tok", quotaUser: "qu", uploadProtocol: "raw" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("tok");
    expect(url.searchParams.get("quotaUser")).toBe("qu");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.has("xgafv")).toBe(false);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new CloudBillingClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1beta/{parent}/prices", { parent: "a/../b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1beta/{parent}/prices", { parent: "a%2Fb" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1beta/{parent}/prices", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new CloudBillingClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta/skuGroups")).toThrow(
      "Unsupported protocol"
    );
    const client = new CloudBillingClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1beta/skuGroups").toString()).toBe("https://example.test/api/v1beta/skuGroups");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ skuGroups: [] })
    );
    const client = new CloudBillingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSkuGroups()).resolves.toEqual({ skuGroups: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CloudBillingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSkuGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new CloudBillingClient({ fetch, maxRetries: 3 });
    await expect(client.getSkuPrice("skus/x/price")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudBillingClient({ fetch, maxRetries: 0 });
    await expect(client.listSkuGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new CloudBillingClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.listSkuGroups({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new CloudBillingClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listSkuGroups()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_sku_groups handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(skuGroups));
    const tools = createMcpTools(new CloudBillingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sku_groups");
    if (!tool) {
      throw new Error("list_sku_groups tool missing");
    }
    const result = await tool.handler({ pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(skuGroups);
  });

  test("get_sku_price validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new CloudBillingClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_sku_price", { name: "bad name!" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_sku_price", { name: "skus/AA95-CD31-42FE/price" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("estimate tools forward the cost scenario body", async () => {
    const { fetch, calls } = mockFetch(() => json({ costEstimationResult: { currencyCode: "USD" } }));
    const server = createMcpServer(new CloudBillingClient({ fetch }));
    const withAccount = await server.callTool("estimate_cost_scenario_for_billing_account", {
      billingAccount: "billingAccounts/ABC",
      costScenario: { workloads: [{ name: "w1" }] },
    });
    expect(withAccount.isError).toBeUndefined();
    const withoutAccount = await server.callTool("estimate_cost_scenario", {
      costScenario: { workloads: [] },
    });
    expect(withoutAccount.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ costScenario: { workloads: [{ name: "w1" }] } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ costScenario: { workloads: [] } });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1beta/billingAccounts/ABC:estimateCostScenario",
      "/v1beta:estimateCostScenario",
    ]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CloudBillingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-cloudbilling-v1beta-openapi");
  });
});
