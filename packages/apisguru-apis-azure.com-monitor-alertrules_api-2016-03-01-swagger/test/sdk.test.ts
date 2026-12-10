import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AlertRuleResource,
  type AlertRuleResourceCollection,
  type FetchLike,
  type RuleMetricDataSource,
  type ThresholdRuleCondition,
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

const METRIC_SOURCE: RuleMetricDataSource = {
  "odata.type": "Microsoft.Azure.Management.Insights.Models.RuleMetricDataSource",
  metricName: "Requests",
  resourceUri: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/sites/site",
};

const THRESHOLD_CONDITION: ThresholdRuleCondition = {
  "odata.type": "Microsoft.Azure.Management.Insights.Models.ThresholdRuleCondition",
  dataSource: METRIC_SOURCE,
  operator: "GreaterThan",
  threshold: 2,
  timeAggregation: "Total",
  windowSize: "PT5M",
};

const ALERT_RULE: AlertRuleResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/microsoft.insights/alertrules/myRuleName",
  location: "West US",
  name: "myRuleName",
  properties: {
    actions: [],
    condition: THRESHOLD_CONDITION,
    description: "Pura Vida",
    isEnabled: true,
    lastUpdatedTime: "2016-11-10T21:04:39.0005255Z",
    name: "myRuleName",
  },
  tags: { hidden: "Resource" },
  type: "Microsoft.Insights/alertRules",
};

const COLLECTION: AlertRuleResourceCollection = { value: [ALERT_RULE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/alertrules",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("alertRulesListBySubscription hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.alertRulesListBySubscription({ subscriptionId: "sub" });
    expect(result).toEqual(COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/microsoft.insights/alertrules");
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("alertRulesListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = createClient({ fetch });
    await client.alertRulesListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "my rg" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourcegroups/my%20rg/providers/microsoft.insights/alertrules"
    );
  });

  test("alertRulesGet sends the bearer token and returns the rule", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_RULE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.alertRulesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      ruleName: "myRuleName",
    });
    expect(result.properties.name).toBe("myRuleName");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg/providers/microsoft.insights/alertrules/myRuleName"
    );
  });

  test("alertRulesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_RULE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.alertRulesCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", ruleName: "myRuleName" },
      ALERT_RULE
    );
    expect(result).toEqual(ALERT_RULE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ALERT_RULE);
  });

  test("alertRulesUpdate issues PATCH with the patch body", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_RULE));
    const client = new OrchidClient({ fetch });
    const patch = { properties: ALERT_RULE.properties, tags: { env: "test" } };
    const result = await client.alertRulesUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", ruleName: "myRuleName" },
      patch
    );
    expect(result).toEqual(ALERT_RULE);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(patch);
  });

  test("alertRulesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.alertRulesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      ruleName: "myRuleName",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.alertRulesListBySubscription({ subscriptionId: "sub" })
    ).resolves.toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .alertRulesListBySubscription({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "404", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.alertRulesGet({ subscriptionId: "sub", resourceGroupName: "rg", ruleName: "r" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.alertRulesListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/microsoft.insights/alertrules")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() =>
      httpClient.alertRulesGet({ subscriptionId: "", resourceGroupName: "rg", ruleName: "r" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" } });
    await expect(client.alertRulesListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.alertRulesListBySubscription({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/microsoft.insights/alertrules");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("alert_rules_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "alert_rules_list_by_subscription");
    if (!tool) {
      throw new Error("alert_rules_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("alert_rules_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("alert_rules_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("alert_rules_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      ruleName: "r",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("alert_rules_create_or_update forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_RULE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("alert_rules_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      ruleName: "myRuleName",
      body: ALERT_RULE,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ALERT_RULE));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("alert_rules_update and alert_rules_delete execute against the mock HTTP server", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ALERT_RULE) : new Response(null, { status: 204 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const update = tools.find((entry) => entry.name === "alert_rules_update");
    const remove = tools.find((entry) => entry.name === "alert_rules_delete");
    if (!update || !remove) {
      throw new Error("update/delete tools missing");
    }
    const params = { subscriptionId: "sub", resourceGroupName: "rg", ruleName: "myRuleName" };
    const updated = await update.handler({ ...params, body: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    const deleted = await remove.handler(params);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });
});
