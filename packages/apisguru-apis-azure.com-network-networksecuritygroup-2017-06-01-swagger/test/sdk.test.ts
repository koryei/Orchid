import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityGroupClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  DefaultSecurityRulesGetInput,
  MCP_TOOLS,
  NetworkSecurityGroupsCreateOrUpdateInput,
  SecurityRulesCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const NSG_BASE =
  "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups";

const NSG_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
  `GET ${NSG_TEMPLATE}`,
  `DELETE ${NSG_TEMPLATE}/{networkSecurityGroupName}`,
  `GET ${NSG_TEMPLATE}/{networkSecurityGroupName}`,
  `PUT ${NSG_TEMPLATE}/{networkSecurityGroupName}`,
  `GET ${NSG_TEMPLATE}/{networkSecurityGroupName}/defaultSecurityRules`,
  `GET ${NSG_TEMPLATE}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
  `GET ${NSG_TEMPLATE}/{networkSecurityGroupName}/securityRules`,
  `DELETE ${NSG_TEMPLATE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
  `GET ${NSG_TEMPLATE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
  `PUT ${NSG_TEMPLATE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
];

const NSG = {
  id: `${NSG_BASE}/testnsg`,
  location: "westus",
  name: "testnsg",
  type: "Microsoft.Network/networkSecurityGroups",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "guid-1",
    securityRules: [],
    defaultSecurityRules: [
      {
        id: `${NSG_BASE}/testnsg/defaultSecurityRules/AllowVnetInBound`,
        name: "AllowVnetInBound",
        properties: {
          access: "Allow",
          direction: "Inbound",
          priority: 65000,
          protocol: "*",
          sourceAddressPrefix: "VirtualNetwork",
          destinationAddressPrefix: "VirtualNetwork",
          sourcePortRange: "*",
          destinationPortRange: "*",
          provisioningState: "Succeeded",
        },
      },
    ],
  },
};

const RULE = {
  id: `${NSG_BASE}/testnsg/securityRules/rule1`,
  name: "rule1",
  properties: {
    access: "Allow",
    direction: "Inbound",
    priority: 130,
    protocol: "*",
    sourceAddressPrefix: "*",
    destinationAddressPrefix: "*",
    sourcePortRange: "*",
    destinationPortRange: "80",
    provisioningState: "Succeeded",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 network security group operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(11);
    for (const expected of EXPECTED_ENDPOINTS) {
      expect(keys.has(expected)).toBe(true);
    }
  });

  test("MCP_TOOLS exposes one tool per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys.size).toBe(EXPECTED_ENDPOINTS.length);
    for (const expected of EXPECTED_ENDPOINTS) {
      expect(toolKeys.has(expected)).toBe(true);
    }
  });

  test("every MCP tool has a schema, handler and description", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("findTool resolves known names and returns undefined otherwise", () => {
    expect(findTool("security_rules_get")?.path).toBe(
      `${NSG_TEMPLATE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`
    );
    expect(findTool("network_security_groups_list_all")?.method).toBe("GET");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkSecurityGroups");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkSecurityGroupClient", () => {
  test("listAll calls the subscription-wide endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [NSG], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("testnsg");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
  });

  test("list scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [NSG] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(NSG_BASE);
  });

  test("get forwards the $expand query parameter", async () => {
    const mock = makeFetch([jsonResponse(NSG)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      expand: "securityRules",
    });

    expect(result?.name).toBe("testnsg");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${NSG_BASE}/testnsg`);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(NSG, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "eastus", properties: { securityRules: [] } };
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body,
    });

    expect(result?.name).toBe("testnsg");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("delete accepts 202 and 204", async () => {
    const mock = makeFetch([emptyResponse(202), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls.length).toBe(2);
  });

  test("listDefaultSecurityRules returns the rule list", async () => {
    const mock = makeFetch([jsonResponse({ value: [RULE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDefaultSecurityRules({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });

    expect(result?.value?.[0]?.name).toBe("rule1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${NSG_BASE}/testnsg/defaultSecurityRules`);
  });

  test("getDefaultSecurityRule resolves the rule name into the path", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDefaultSecurityRule({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      defaultSecurityRuleName: "AllowVnetInBound",
    });

    expect(result?.name).toBe("rule1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${NSG_BASE}/testnsg/defaultSecurityRules/AllowVnetInBound`
    );
  });

  test("listSecurityRules returns the rule list", async () => {
    const mock = makeFetch([jsonResponse({ value: [RULE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSecurityRules({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });

    expect(result?.value?.length).toBe(1);
  });

  test("getSecurityRule returns a single rule", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSecurityRule({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });

    expect(result?.properties?.priority).toBe(130);
  });

  test("createOrUpdateSecurityRule PUTs the rule body", async () => {
    const mock = makeFetch([jsonResponse(RULE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      properties: { access: "Deny" as const, direction: "Outbound" as const, priority: 100, protocol: "*" as const },
    };
    const result = await client.createOrUpdateSecurityRule({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
      body,
    });

    expect(result?.name).toBe("rule1");
    expect(mock.calls[0]?.body).toContain('"access":"Deny"');
  });

  test("deleteSecurityRule accepts 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteSecurityRule({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [NSG] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", networkSecurityGroupName: "gone" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new NetworkSecurityGroupClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });
});

describe("MCP tool handlers", () => {
  test("network_security_groups_list_all handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [NSG] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_security_groups_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("network_security_groups_list handler rejects unknown keys", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_security_groups_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ subscriptionId: "s", rg: "rg1" }).success).toBe(false);
    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    await entry.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(NSG_BASE);
  });

  test("network_security_groups_get handler passes $expand through", async () => {
    const mock = makeFetch([jsonResponse(NSG)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_security_groups_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      expand: "securityRules",
    });
    expect(result).toEqual(NSG);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("securityRules");
  });

  test("network_security_groups_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(NSG, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_security_groups_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { location: "eastus" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("network_security_groups_delete handler reports deletion", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_security_groups_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("default_security_rules_list handler returns the rules", async () => {
    const mock = makeFetch([jsonResponse({ value: [RULE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "default_security_rules_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(result).toEqual({ value: [RULE] });
  });

  test("default_security_rules_get handler resolves the rule name", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "default_security_rules_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/defaultSecurityRules/AllowVnetInBound");
  });

  test("security_rules_list handler returns the rules", async () => {
    const mock = makeFetch([jsonResponse({ value: [RULE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_rules_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(result).toEqual({ value: [RULE] });
  });

  test("security_rules_get handler returns a single rule", async () => {
    const mock = makeFetch([jsonResponse(RULE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_rules_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });
    expect(result).toEqual(RULE);
  });

  test("security_rules_create_or_update handler sends the rule body", async () => {
    const mock = makeFetch([jsonResponse(RULE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_rules_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
      body: { properties: { access: "Allow", direction: "Inbound", priority: 130, protocol: "*" } },
    });
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain('"priority":130');
  });

  test("security_rules_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_rules_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });
});

describe("Zod schemas", () => {
  test("NetworkSecurityGroupsCreateOrUpdateInput rejects unknown properties", () => {
    expect(
      NetworkSecurityGroupsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkSecurityGroupName: "n",
        body: {},
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("NetworkSecurityGroupsCreateOrUpdateInput requires the body", () => {
    expect(
      NetworkSecurityGroupsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkSecurityGroupName: "n",
      }).success
    ).toBe(false);
  });

  test("DefaultSecurityRulesGetInput requires the rule name", () => {
    expect(
      DefaultSecurityRulesGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkSecurityGroupName: "n",
      }).success
    ).toBe(false);
    expect(
      DefaultSecurityRulesGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkSecurityGroupName: "n",
        defaultSecurityRuleName: "AllowVnetInBound",
      }).success
    ).toBe(true);
  });

  test("SecurityRulesCreateOrUpdateInput validates the rule enum values", () => {
    const base = {
      subscriptionId: "s",
      resourceGroupName: "rg",
      networkSecurityGroupName: "n",
      securityRuleName: "rule1",
    };
    expect(
      SecurityRulesCreateOrUpdateInput.safeParse({ ...base, body: { properties: { access: "Nope" } } }).success
    ).toBe(false);
    expect(
      SecurityRulesCreateOrUpdateInput.safeParse({
        ...base,
        body: { properties: { access: "Allow", direction: "Inbound", protocol: "Tcp", priority: 100 } },
      }).success
    ).toBe(true);
  });
});
