import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AlertRule,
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

const SUB = "b368ca2f-e298-46b7-b0ab-012281956afa";
const RG = "MyAlertRules";
const NAME = "MyAlertRule";
const COLLECTION = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules`;
const RULE_PATH = `${COLLECTION}/{alertRuleName}`;

const RULE: AlertRule = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.alertsManagement/smartDetectorAlertRules/${NAME}`,
  name: NAME,
  type: "Microsoft.AlertsManagement/smartDetectorAlertRules",
  properties: {
    state: "Enabled",
    severity: "Sev3",
    frequency: "PT5M",
    detector: { id: "VMMemoryLeak" },
    scope: [
      `/subscriptions/${SUB}/resourceGroups/vms/providers/Microsoft.Compute/virtualMachines/vm1`,
    ],
    actionGroups: {
      groupIds: [
        `/subscriptions/${SUB}/resourcegroups/MyActionGroups/providers/microsoft.insights/actionGroups/MyActionGroup`,
      ],
    },
    description: "Sample smart detector alert rule description",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual([
      `DELETE ${RULE_PATH}`,
      `GET ${COLLECTION}`,
      `GET ${RULE_PATH}`,
      `GET /subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules`,
      `PUT ${RULE_PATH}`,
    ].sort());
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAlertRules hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [RULE] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listAlertRules({ subscriptionId: SUB });
    expect(result.value).toEqual([RULE]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/microsoft.alertsManagement/smartDetectorAlertRules`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAlertRulesByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch });
    const result = await client.listAlertRulesByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.alertsManagement/smartDetectorAlertRules`
    );
  });

  test("getAlertRule forwards expandDetector and a per-call api version", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const client = new OrchidClient({ fetch });
    const rule = await client.getAlertRule(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        alertRuleName: NAME,
        expandDetector: true,
      },
      { apiVersion: "2020-01-01" }
    );
    expect(rule.name).toBe(NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/smartDetectorAlertRules/${NAME}`)).toBe(true);
    expect(url.searchParams.get("expandDetector")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateAlertRule sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateAlertRule({
      subscriptionId: SUB,
      resourceGroupName: RG,
      alertRuleName: NAME,
      body: RULE,
    });
    expect(created).toEqual(RULE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RULE);
  });

  test("deleteAlertRule resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteAlertRule({ subscriptionId: SUB, resourceGroupName: RG, alertRuleName: NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(RULE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getAlertRule({ subscriptionId: SUB, resourceGroupName: RG, alertRuleName: NAME })
    ).resolves.toEqual(RULE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAlertRules({ subscriptionId: SUB })
      .catch((err: unknown) => err);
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
    await expect(client.listAlertRules({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAlertRules({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listAlertRulesByResourceGroup({ subscriptionId: SUB, resourceGroupName: "../other" })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listAlertRules({ subscriptionId: SUB })).rejects.toThrow(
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
      client.listAlertRules({ subscriptionId: SUB }, { signal: controller.signal })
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
    const { fetch } = mockFetch(() => json({ value: [RULE] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "smart_detector_alert_rules_list");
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
    const invalid = await server.callTool("smart_detector_alert_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      alertRuleName: NAME,
      body: { properties: { state: "Enabled" } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("smart_detector_alert_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      alertRuleName: NAME,
      body: RULE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler returns a confirmation payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("smart_detector_alert_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      alertRuleName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: NAME });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
