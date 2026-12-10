import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LogSearchRuleResource,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "b67f7fec-69fc-4974-9099-a26bd6ffeda3";
const RG = "Rac46PostSwapRG";
const NAME = "logalertfoo";
const COLLECTION = "/subscriptions/{subscriptionId}/providers/microsoft.insights/scheduledQueryRules";
const GROUP = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules";
const RULE = `${GROUP}/{ruleName}`;

const RULE_RESOURCE: LogSearchRuleResource = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/scheduledQueryRules/${NAME}`,
  location: "eastus",
  name: NAME,
  type: "Microsoft.Insights/scheduledQueryRules",
  tags: {},
  properties: {
    description: "log alert description",
    enabled: "true",
    schedule: { frequencyInMinutes: 15, timeWindowInMinutes: 15 },
    source: {
      dataSourceId: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/components/sampleAI`,
      query: "requests",
      queryType: "ResultCount",
    },
    action: {
      "odata.type":
        "Microsoft.WindowsAzure.Management.Monitoring.Alerts.Models.Microsoft.AppInsights.Nexus.DataContracts.Resources.ScheduledQueryRules.AlertingAction",
      severity: "1",
      trigger: { threshold: 3, thresholdOperator: "GreaterThan" },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      [
        `DELETE ${RULE}`,
        `GET ${COLLECTION}`,
        `GET ${GROUP}`,
        `GET ${RULE}`,
        `PATCH ${RULE}`,
        `PUT ${RULE}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription collection with api-version and filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [RULE_RESOURCE] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listBySubscription({ subscriptionId: SUB, filter: "enabled eq 'true'" });
    expect(result.value).toEqual([RULE_RESOURCE]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/microsoft.insights/scheduledQueryRules`);
    expect(url.searchParams.get("api-version")).toBe("2018-04-16");
    expect(url.searchParams.get("$filter")).toBe("enabled eq 'true'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const result = await client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/microsoft.insights/scheduledQueryRules`
    );
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("get forwards a per-call api version", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE));
    const client = new OrchidClient({ fetch });
    const rule = await client.get(
      { subscriptionId: SUB, resourceGroupName: RG, ruleName: NAME },
      { apiVersion: "2018-03-01" }
    );
    expect(rule.name).toBe(NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/scheduledQueryRules/${NAME}`)).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      ruleName: NAME,
      body: RULE_RESOURCE,
    });
    expect(created).toEqual(RULE_RESOURCE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RULE_RESOURCE as unknown);
  });

  test("update sends a patch body on PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE));
    const client = new OrchidClient({ fetch });
    const patched = await client.update({
      subscriptionId: SUB,
      resourceGroupName: RG,
      ruleName: NAME,
      body: { properties: { enabled: "false" } },
    });
    expect(patched).toEqual(RULE_RESOURCE);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: "false" } });
  });

  test("remove resolves on 200 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.remove({ subscriptionId: SUB, resourceGroupName: RG, ruleName: NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(RULE_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, ruleName: NAME })
    ).resolves.toEqual(RULE_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscription({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBySubscription({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscription({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: "../other" })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listBySubscription({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(
      client.listBySubscription({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [RULE_RESOURCE] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "scheduled_query_rules_list_by_subscription");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("scheduled_query_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      ruleName: NAME,
      body: { properties: { source: { dataSourceId: "x" } } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("scheduled_query_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      ruleName: NAME,
      body: RULE_RESOURCE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("update handler forwards the patch payload", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("scheduled_query_rules_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      ruleName: NAME,
      body: { properties: { enabled: "false" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: "false" } });
  });

  test("delete handler returns a confirmation payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("scheduled_query_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      ruleName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: NAME });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
