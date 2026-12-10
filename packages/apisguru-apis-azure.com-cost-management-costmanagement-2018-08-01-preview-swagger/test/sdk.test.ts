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

const SUB = "55312978-ba1b-415c-9304-c6b9c43c0481";
const RG = "my-rg";

describe("SDK endpoint manifest", () => {
  test("covers all 55 OpenAPI operations with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
    expect(duplicates).toEqual([]);
    expect(keys).toHaveLength(55);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const operationIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    const duplicateIds = operationIds.filter((id, index) => operationIds.indexOf(id) !== index);
    expect(duplicateIds).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("alertsList hits the subscription alerts path with api-version and paging params", async () => {
    const payload = { value: [{ name: "alert-1", properties: { status: "Active" } }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.alertsList({ subscriptionId: SUB }, { top: 5, filter: "properties/status eq 'Active'" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.CostManagement/alerts`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("properties/status eq 'Active'");
    expect(url.searchParams.has("$skiptoken")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("alertsUpdateSubscriptionAlertStatus sends a PATCH JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "alert-1", properties: { status: "Resolved" } }));
    const client = createClient({ fetch });
    const result = await client.alertsUpdateSubscriptionAlertStatus(
      { subscriptionId: SUB, alertId: "alert-1" },
      { properties: { status: "Resolved" } }
    );
    expect(result.properties?.status).toBe("Resolved");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.CostManagement/alerts/alert-1/updateStatus`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { status: "Resolved" } });
  });

  test("queryResourceGroup POSTs the report definition to the lowercase resourcegroups path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ properties: { columns: [{ name: "PreTaxCost", type: "Number" }], rows: [[1.5]] } }] })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    const result = await client.queryResourceGroup(
      { subscriptionId: SUB, resourceGroupName: RG },
      { type: "Usage", timeframe: "MonthToDate" }
    );
    expect(result.value?.[0]?.properties?.rows).toEqual([[1.5]]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.CostManagement/Query`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ type: "Usage", timeframe: "MonthToDate" });
  });

  test("reportsCreateOrUpdate PUTs a report and connectorGet returns a connector", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("connectors")
        ? json({ name: "AWSBillingAccount", kind: "aws", properties: { status: "active" } })
        : json({ name: "TestReport", properties: { format: "Csv" } }, 201)
    );
    const client = new OrchidClient({ fetch });
    const report = await client.reportsCreateOrUpdate(
      { subscriptionId: SUB, reportName: "TestReport" },
      { properties: { format: "Csv" } }
    );
    expect(report.properties?.format).toBe("Csv");
    const connector = await client.connectorGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      connectorName: "AWSBillingAccount",
    });
    expect(connector.kind).toBe("aws");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.CostManagement/reports/TestReport`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.CostManagement/connectors/AWSBillingAccount`
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the parsed body when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const bad = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(bad.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in ids and cross-protocol base URLs", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.alertsList({ subscriptionId: "../other" })).toThrow("must not contain a slash");
    expect(() => client.alertsList({ subscriptionId: "" })).toThrow("must not be empty");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const encoded = client.buildUrl(`/subscriptions/${encodeURIComponent("a b")}/x`).toString();
    expect(encoded).toContain("a%20b");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(55);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(55);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(55);
    expect(names).toContain("alerts_list");
    expect(names).toContain("operations_list");
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.CostManagement/budgets/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ name: "Microsoft.CostManagement/budgets/read" }],
    });
  });

  test("alerts_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("alerts_list", { subscriptionId: SUB, top: 0 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const failure = await server.callTool("alerts_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("query_subscription forwards the body and returns the parsed payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ properties: { rows: [[7]] } }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("query_subscription", {
      subscriptionId: SUB,
      body: { type: "Usage", timeframe: "MonthToDate" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ properties: { rows: [[7]] } }] });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.CostManagement/Query`
    );
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(55);
  });
});
