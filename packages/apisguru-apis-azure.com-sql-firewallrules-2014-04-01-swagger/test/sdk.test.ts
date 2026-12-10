import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FirewallRulesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FirewallRule,
  type ServerScope,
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

const SCOPE: ServerScope = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "firewallrulecrudtest-12",
  serverName: "firewallrulecrudtest-6285",
};
const RULE_NAME = "firewallrulecrudtest-2304";
const RULES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules";
const BASE = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/firewallRules`;
const SAMPLE_RULE: FirewallRule = {
  id: `${BASE}/${RULE_NAME}`,
  kind: "v12.0",
  location: "Japan East",
  name: RULE_NAME,
  properties: { startIpAddress: "0.0.0.0", endIpAddress: "0.0.0.0" },
  type: "Microsoft.Sql/servers/firewallRules",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${RULES_TEMPLATE}`,
      `DELETE ${RULES_TEMPLATE}/{firewallRuleName}`,
      `GET ${RULES_TEMPLATE}/{firewallRuleName}`,
      `PUT ${RULES_TEMPLATE}/{firewallRuleName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("FirewallRulesClient", () => {
  test("listByServer targets the management host with api-version and auth header", async () => {
    const payload = { value: [SAMPLE_RULE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FirewallRulesClient({ fetch, token: "secret-token" });
    const result = await client.listByServer(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get builds the firewall rule path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RULE));
    const client = createClient({ fetch });
    const rule = await client.get(SCOPE, RULE_NAME);
    expect(rule).toEqual(SAMPLE_RULE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/${RULE_NAME}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RULE, 201));
    const client = createClient({ fetch });
    const body: FirewallRule = { properties: { startIpAddress: "10.0.0.1", endIpAddress: "10.0.0.9" } };
    const created = await client.createOrUpdate(SCOPE, RULE_NAME, body);
    expect(created).toEqual(SAMPLE_RULE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/${RULE_NAME}`);
  });

  test("delete resolves on 204 NoContent", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.delete(SCOPE, RULE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/${RULE_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new FirewallRulesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByServer(SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new FirewallRulesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listByServer(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new FirewallRulesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SCOPE, "../secrets")).rejects.toThrow("Path traversal segment rejected");
    await expect(traversal.get(SCOPE, "a/../b")).rejects.toThrow("Path traversal segment rejected");
    await expect(traversal.get(SCOPE, "")).rejects.toThrow("Missing path parameter: firewallRuleName");

    const malformed = new FirewallRulesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByServer(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new FirewallRulesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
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

  test("list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SAMPLE_RULE] }));
    const tools = createMcpTools(new FirewallRulesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firewall_rules_list_by_server");
    if (!tool) {
      throw new Error("firewall_rules_list_by_server tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [SAMPLE_RULE] });
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new FirewallRulesClient({ fetch }));
    const invalid = await server.callTool("firewall_rules_get", { ...SCOPE, firewallRuleName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("firewall_rules_get", { ...SCOPE, firewallRuleName: RULE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body, delete runs, unknown tools fail", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SAMPLE_RULE, 201) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new FirewallRulesClient({ fetch }));
    const body: FirewallRule = { properties: { startIpAddress: "0.0.0.0", endIpAddress: "0.0.0.0" } };
    const created = await server.callTool("firewall_rules_create_or_update", {
      ...SCOPE,
      firewallRuleName: RULE_NAME,
      body,
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const removed = await server.callTool("firewall_rules_delete", { ...SCOPE, firewallRuleName: RULE_NAME });
    expect(removed.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
