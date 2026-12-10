import { describe, expect, test } from "bun:test";
import {
  AlertRuleIncidentsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Incident,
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

const SUBSCRIPTION = "b67f7fec-69fc-4974-9099-a26bd6ffeda3";
const RESOURCE_GROUP = "Rac46PostSwapRG";
const RULE_NAME = "myRuleName";
const INCIDENT_NAME = "Website_started";

const INCIDENT: Incident = {
  activatedTime: "2017-09-13T15:45:26.9792776Z",
  isActive: true,
  name: INCIDENT_NAME,
  resolvedTime: "2017-09-13T22:14:28.9792776Z",
  ruleName: RULE_NAME,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}/incidents`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}/incidents/{incidentName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AlertRuleIncidentsClient", () => {
  test("listByAlertRule targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [INCIDENT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AlertRuleIncidentsClient({ fetch, token: "secret-token" });
    const result = await client.listByAlertRule(SUBSCRIPTION, RESOURCE_GROUP, RULE_NAME);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/microsoft.insights/alertrules/${RULE_NAME}/incidents`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get appends the incident name segment and returns the incident", async () => {
    const { fetch, calls } = mockFetch(() => json(INCIDENT));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, RULE_NAME, INCIDENT_NAME);
    expect(result).toEqual(INCIDENT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/microsoft.insights/alertrules/${RULE_NAME}/incidents/${INCIDENT_NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [INCIDENT] })
    );
    const client = new AlertRuleIncidentsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByAlertRule(SUBSCRIPTION, RESOURCE_GROUP, RULE_NAME)).resolves.toEqual({
      value: [INCIDENT],
    });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new AlertRuleIncidentsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .get(SUBSCRIPTION, RESOURCE_GROUP, RULE_NAME, INCIDENT_NAME)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AlertRuleIncidentsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", RULE_NAME, INCIDENT_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new AlertRuleIncidentsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByAlertRule(SUBSCRIPTION, RESOURCE_GROUP, RULE_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new AlertRuleIncidentsClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new AlertRuleIncidentsClient({ headers: { "X-Test": "value\r\nInjected: 1" } }).buildUrl("/subscriptions")
    ).not.toThrow();
    const headerClient = new AlertRuleIncidentsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(headerClient.listByAlertRule(SUBSCRIPTION, RESOURCE_GROUP, RULE_NAME)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("alert_rule_incidents_list_by_alert_rule handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [INCIDENT] }));
    const tools = createMcpTools(new AlertRuleIncidentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "alert_rule_incidents_list_by_alert_rule");
    if (!tool) {
      throw new Error("alert_rule_incidents_list_by_alert_rule tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ruleName: RULE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [INCIDENT] }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("alert_rule_incidents_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new AlertRuleIncidentsClient({ fetch }));
    const invalid = await server.callTool("alert_rule_incidents_get", { subscriptionId: "", ruleName: RULE_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alert_rule_incidents_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ruleName: RULE_NAME,
      incidentName: INCIDENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists both operations", async () => {
    const server = createMcpServer(new AlertRuleIncidentsClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
