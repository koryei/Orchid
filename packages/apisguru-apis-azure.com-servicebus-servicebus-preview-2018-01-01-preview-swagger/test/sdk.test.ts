import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkRuleSet,
  type SBNamespace,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const NS = "sdk-namespace-1";
const NS_PATH = `/subscriptions/${SUB}/resourceGroups/rg-1/providers/Microsoft.ServiceBus/namespaces/${NS}`;
const NS_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain(`GET ${NS_TEMPLATE}`);
    expect(keys).toContain(`PUT ${NS_TEMPLATE}/networkrulesets/default`);
    expect(keys).toContain(`DELETE ${NS_TEMPLATE}/ipfilterrules/{ipFilterRuleName}`);
    expect(keys).toContain(`GET ${NS_TEMPLATE}/virtualnetworkrules/{virtualNetworkRuleName}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ServiceBus/namespaces/write" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceBus/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists namespaces by resource group and sends the bearer token", async () => {
    const payload = { value: [{ name: NS, location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: SUB, token: "token-value" });
    const result = await client.namespacesListByResourceGroup({ resourceGroupName: "rg-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/rg-1/providers/Microsoft.ServiceBus/namespaces`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("namespace CRUD sends the right verb, path and JSON body", async () => {
    const namespace: SBNamespace = { location: "eastus", sku: { name: "Standard" } };
    const { fetch, calls } = mockFetch(() => json(namespace));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const path = { resourceGroupName: "rg-1", namespaceName: NS };

    await client.namespacesGet(path);
    await client.namespacesCreateOrUpdate(path, namespace);
    await client.namespacesUpdate(path, { tags: { a: "b" } });
    await client.namespacesDelete(path);

    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((c) => new URL(c.url).pathname === NS_PATH)).toBe(true);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(namespace);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("network rule set round-trips a nested payload", async () => {
    const ruleSet: NetworkRuleSet = {
      properties: { defaultAction: "Deny", ipRules: [{ action: "Allow", ipMask: "1.1.1.1" }] },
    };
    const { fetch, calls } = mockFetch(() => json(ruleSet));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.namespacesCreateOrUpdateNetworkRuleSet(
      { resourceGroupName: "rg-1", namespaceName: NS },
      ruleSet
    );
    expect(result).toEqual(ruleSet);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NS_PATH}/networkrulesets/default`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ruleSet);
  });

  test("ip filter and virtual network rule helpers encode path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { ipMask: "10.0.0.0/8" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const path = { resourceGroupName: "rg-1", namespaceName: NS };
    await client.namespacesGetIpFilterRule({ ...path, ipFilterRuleName: "rule 1" });
    await client.namespacesListVirtualNetworkRules(path);
    await client.namespacesGetVirtualNetworkRule({ ...path, virtualNetworkRuleName: "vnet-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NS_PATH}/ipfilterrules/rule%201`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NS_PATH}/virtualnetworkrules`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${NS_PATH}/virtualnetworkrules/vnet-1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.namespacesList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.namespacesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.namespacesGet({ resourceGroupName: "rg-1", namespaceName: NS })).rejects.toThrow(
      "HTTP 401"
    );
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.namespacesList()).rejects.toThrow("Malformed JSON response");
  });

  test("requires the subscription id and rejects unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.namespacesList()).rejects.toThrow("Missing path parameter: subscriptionId");
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/providers/Microsoft.ServiceBus/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("namespaces_get handler executes the SDK call", async () => {
    const namespace = { name: NS, location: "eastus" };
    const { fetch } = mockFetch(() => json(namespace));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "namespaces_get");
    if (!tool) {
      throw new Error("namespaces_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg-1", namespaceName: NS });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(namespace);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("namespaces_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("namespaces_get", { resourceGroupName: "rg-1", namespaceName: NS });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete handlers report a confirmation payload and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("namespaces_delete", { resourceGroupName: "rg-1", namespaceName: NS });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true, namespaceName: NS });
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
