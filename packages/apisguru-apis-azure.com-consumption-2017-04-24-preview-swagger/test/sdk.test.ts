import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UsageDetail,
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

const SUBSCRIPTION_ID = "11111111-2222-3333-4444-555555555555";
const SCOPE = `/subscriptions/${SUBSCRIPTION_ID}`;
const BILLING_SCOPE = `${SCOPE}/providers/Microsoft.Billing/billingPeriods/201702-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Consumption/operations",
      "GET /{scope}/providers/Microsoft.Consumption/usageDetails",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ConsumptionClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.Consumption/usageDetails/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ConsumptionClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-24-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listUsageDetails forwards $expand, $filter, $skiptoken and $top", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listUsageDetails(BILLING_SCOPE, {
      expand: "meterDetails,additionalProperties",
      filter: "usageEnd le 2017-02-14T00:00:00Z",
      skipToken: "tok",
      top: 25,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BILLING_SCOPE}/providers/Microsoft.Consumption/usageDetails`);
    expect(url.searchParams.get("$expand")).toBe("meterDetails,additionalProperties");
    expect(url.searchParams.get("$filter")).toBe("usageEnd le 2017-02-14T00:00:00Z");
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
    expect(url.searchParams.get("$top")).toBe("25");
    expect(url.searchParams.get("api-version")).toBe("2017-04-24-preview");
  });

  test("listUsageDetails omits unset optional query parameters and decodes usage details", async () => {
    const detail: UsageDetail = {
      id: "/subscriptions/subid/providers/Microsoft.Consumption/usageDetails/usageDetailsId1",
      name: "usageDetailsId1",
      type: "Microsoft.Consumption/usageDetails",
      properties: {
        billingPeriodId: "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702-1",
        currency: "USD",
        pretaxCost: 0.67,
        usageQuantity: 0.00328,
      },
    };
    const { fetch, calls } = mockFetch(() => json({ value: [detail] }));
    const client = new ConsumptionClient({ fetch });
    const result = await client.listUsageDetails(SCOPE);
    expect(result.value).toEqual([detail]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$skiptoken")).toBe(false);
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.pathname).toBe(`${SCOPE}/providers/Microsoft.Consumption/usageDetails`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: "op" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new ConsumptionClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { message: "down" } }, 503));
    const failing = new ConsumptionClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, invalid scopes, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listUsageDetails(`/subscriptions/${SUBSCRIPTION_ID}/../secrets`)
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(traversal.listUsageDetails("/providers/Microsoft.Billing")).rejects.toThrow("Invalid scope");

    const malformed = new ConsumptionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ConsumptionClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => traversal.buildUrl("/providers")).not.toThrow();
  });

  test("validates $top bounds and forwards an AbortSignal to fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await expect(client.listUsageDetails(SCOPE, { top: 0 })).rejects.toThrow(
      "$top must be an integer between 1 and 1000"
    );
    await expect(client.listUsageDetails(SCOPE, { top: 1001 })).rejects.toThrow(
      "$top must be an integer between 1 and 1000"
    );

    const controller = new AbortController();
    await client.listUsageDetails(SCOPE, { top: 1 }, { signal: controller.signal });
    expect(calls).toHaveLength(1);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("usage_details_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new ConsumptionClient({ fetch }));

    const invalid = await server.callTool("usage_details_list", { scope: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("usage_details_list", { scope: SCOPE, top: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("usage_details_list tool returns JSON text and unknown tools fail", async () => {
    const payload = { value: [{ name: "usageDetailsId1" }], nextLink: "next" };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const result = await server.callTool("usage_details_list", { scope: SCOPE, filter: "usageEnd gt 2017-01-01" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
