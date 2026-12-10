import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ALERT_RULE,
  ERROR_RESPONSE,
  GROUP_RULES_PATH,
  PAGED_RULES_LIST,
  RESOURCE_GROUP,
  RULE_NAME,
  RULE_PARAMS,
  RULE_PATH,
  RULES_LIST,
  SUB_ID,
  SUBSCRIPTION_RULES_PATH,
} from "./fixtures";

const SUBSCRIPTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules";
const RULE_TEMPLATE = `${GROUP_TEMPLATE}/{alertRuleName}`;

const EXPECTED_ENDPOINTS = [
  `GET ${SUBSCRIPTION_TEMPLATE}`,
  `GET ${GROUP_TEMPLATE}`,
  `DELETE ${RULE_TEMPLATE}`,
  `GET ${RULE_TEMPLATE}`,
  `PATCH ${RULE_TEMPLATE}`,
  `PUT ${RULE_TEMPLATE}`,
];

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listAlertRules hits the subscription rules path with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(RULES_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listAlertRules(SUB_ID);
    expect(result.value?.length).toBe(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_RULES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAlertRulesByResourceGroup sends expandDetector and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGED_RULES_LIST));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.listAlertRulesByResourceGroup(
      { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP },
      { expandDetector: true }
    );
    expect(result.nextLink).toBe("https://management.azure.com/subscriptions/page2");
    expect(calls[0]?.url.pathname).toBe(GROUP_RULES_PATH);
    expect(calls[0]?.url.searchParams.get("expandDetector")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("getAlertRule interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_RULE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.getAlertRule(RULE_PARAMS);
    expect(result.name).toBe(RULE_NAME);
    expect(calls[0]?.url.pathname).toBe(RULE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateAlertRule PUTs the JSON body and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_RULE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateAlertRule(RULE_PARAMS, ALERT_RULE);
    expect(result.properties?.severity).toBe("Sev3");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(RULE_NAME);
  });

  test("patchAlertRule sends PATCH with the patch object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...ALERT_RULE, properties: { state: "Disabled" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchAlertRule(RULE_PARAMS, { properties: { state: "Disabled" } });
    expect(result.properties?.state).toBe("Disabled");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.state).toBe("Disabled");
  });

  test("deleteAlertRule resolves undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteAlertRule(RULE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_RESPONSE, 429, { "Retry-After": "0" }) : json(ALERT_RULE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAlertRule(RULE_PARAMS)).resolves.toEqual(ALERT_RULE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAlertRules(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_RESPONSE);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAlertRule({ ...RULE_PARAMS, alertRuleName: "Missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAlertRules(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/microsoft.alertsManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SUBSCRIPTION_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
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
    await expect(client.listAlertRules(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_alert_rules handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(RULES_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_alert_rules");
    if (!tool) {
      throw new Error("list_alert_rules tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value.length).toBe(2);
  });

  test("get_alert_rule validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_alert_rule", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      alertRuleName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_alert_rule", RULE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update_alert_rule and delete_alert_rule round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ALERT_RULE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_or_update_alert_rule", { ...RULE_PARAMS, body: ALERT_RULE });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(RULE_NAME);
    const deleted = await server.callTool("delete_alert_rule", RULE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("patch_alert_rule and list_alert_rules_by_resource_group are wired to the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? json({ ...ALERT_RULE, properties: { state: "Disabled" } }) : json(PAGED_RULES_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("patch_alert_rule", {
      ...RULE_PARAMS,
      body: { properties: { state: "Disabled" } },
    });
    expect(patched.isError).toBeUndefined();
    expect(JSON.parse(patched.content[0]?.text ?? "{}").properties.state).toBe("Disabled");
    const listed = await server.callTool("list_alert_rules_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      expandDetector: false,
    });
    expect(listed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "GET"]);
    expect(calls[1]?.url.pathname).toBe(GROUP_RULES_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
