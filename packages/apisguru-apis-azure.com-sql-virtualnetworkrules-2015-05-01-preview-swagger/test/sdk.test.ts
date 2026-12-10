import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkRulesClient,
  createClient,
  type FetchLike,
  type VirtualNetworkRule,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "Default";
const SERVER = "vnet-test-svr";
const RULE_NAME = "vnet-firewall-rule";
const RULES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/virtualNetworkRules";
const RULES_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/virtualNetworkRules`;

const sampleRule: VirtualNetworkRule = {
  id: `${RULES_PATH}/${RULE_NAME}`,
  name: RULE_NAME,
  properties: {
    ignoreMissingVnetServiceEndpoint: false,
    state: "Ready",
    virtualNetworkSubnetId:
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.Network/virtualNetworks/testvnet/subnets/testsubnet",
  },
  type: "Microsoft.Sql/servers/virtualNetworkRules",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${RULES_TEMPLATE}`,
      `DELETE ${RULES_TEMPLATE}/{virtualNetworkRuleName}`,
      `GET ${RULES_TEMPLATE}/{virtualNetworkRuleName}`,
      `PUT ${RULES_TEMPLATE}/{virtualNetworkRuleName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VirtualNetworkRulesClient", () => {
  test("listByServer targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleRule], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkRulesClient({ fetch, token: "secret-token" });
    const result = await client.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(RULES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get resolves the rule name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRule));
    const client = createClient({ fetch });
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, RULE_NAME)).resolves.toEqual(sampleRule);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RULES_PATH}/${RULE_NAME}`);
  });

  test("createOrUpdate sends a JSON body and returns the created rule", async () => {
    const body: VirtualNetworkRule = { properties: { virtualNetworkSubnetId: "subnet-id" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, id: "created" }, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, SERVER, RULE_NAME, body);
    expect(result.id).toBe("created");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, SERVER, RULE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RULES_PATH}/${RULE_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new VirtualNetworkRulesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VirtualNetworkRulesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, RULE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, "../secrets")).rejects.toThrow(
      "Invalid path parameter: virtualNetworkRuleName"
    );
    await expect(traversal.get("", RESOURCE_GROUP, SERVER, RULE_NAME)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new VirtualNetworkRulesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, RULE_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new VirtualNetworkRulesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("virtual_network_rules_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleRule] }));
    const tools = createMcpTools(new VirtualNetworkRulesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_rules_list_by_server");
    if (!tool) {
      throw new Error("virtual_network_rules_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [sampleRule] }));
  });

  test("virtual_network_rules_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VirtualNetworkRulesClient({ fetch }));
    const invalid = await server.callTool("virtual_network_rules_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      virtualNetworkRuleName: RULE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_rules_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      virtualNetworkRuleName: RULE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("virtual_network_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleRule, 201));
    const server = createMcpServer(new VirtualNetworkRulesClient({ fetch }));
    const body = { properties: { virtualNetworkSubnetId: "subnet-id" } };
    const result = await server.callTool("virtual_network_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      virtualNetworkRuleName: RULE_NAME,
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
