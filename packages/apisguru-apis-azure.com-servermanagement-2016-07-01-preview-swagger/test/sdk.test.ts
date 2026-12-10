import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServerManagementClient,
  createClient,
  type FetchLike,
  type GatewayParameters,
  type GatewayResource,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const GATEWAY = "gw1";
const NODE = "node1";
const SESSION = "session1";
const PSSESSION = "ps1";
const RG_NODES = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServerManagement/nodes`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/profile",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/regenerateprofile",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/upgradetolatest",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/cancel",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/invokeCommand",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/tab",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ServerManagementClient", () => {
  test("listGateways targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: GATEWAY }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ServerManagementClient({ fetch, token: "secret-token" });
    const result = await client.listGateways(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ServerManagement/gateways`);
    expect(url.searchParams.get("api-version")).toBe("2016-07-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getGateway forwards $expand and createGateway sends a JSON body", async () => {
    const gateway: GatewayResource = {
      id: "gw-id",
      name: GATEWAY,
      properties: { upgradeMode: "Manual" },
    };
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = createClient({ fetch });
    const fetched = await client.getGateway(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY, "status");
    expect(fetched).toEqual(gateway);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("status");

    const body: GatewayParameters = { location: "westus", properties: { upgradeMode: "Automatic" } };
    await client.createGateway(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY, body);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("deleteGateway and deleteSession resolve on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ServerManagementClient({ fetch });
    await expect(client.deleteGateway(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY)).resolves.toBeUndefined();
    await expect(client.deleteSession(SUBSCRIPTION, RESOURCE_GROUP, NODE, SESSION)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${RG_NODES}/${NODE}/sessions/${SESSION}`);
  });

  test("PowerShell helpers hit the nested pssessions routes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ results: ["Get-Child"] }) : json({ command: "Get-Child", completed: true })
    );
    const client = new ServerManagementClient({ fetch });
    const tab = await client.powerShellTabCompletion(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      NODE,
      SESSION,
      PSSESSION,
      { command: "Get-Ch" }
    );
    expect(tab.results).toEqual(["Get-Child"]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/pssessions/${PSSESSION}/tab`)).toBe(true);

    const invoked = await client.invokePowerShellCommand(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      NODE,
      SESSION,
      PSSESSION,
      { properties: { command: "Get-ChildItem" } }
    );
    expect(invoked?.completed).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { command: "Get-ChildItem" } });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const nodes = { value: [{ name: NODE }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(nodes)
    );
    const client = new ServerManagementClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNodes(SUBSCRIPTION)).resolves.toEqual(nodes);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServerManagementClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listNodes(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ServerManagementClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getGateway(SUBSCRIPTION, "..", GATEWAY)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ServerManagementClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listNodes(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ServerManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("gateway_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: GATEWAY }] }));
    const tools = createMcpTools(new ServerManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_list");
    if (!tool) {
      throw new Error("gateway_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"gw1"}]}');
  });

  test("node_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServerManagementClient({ fetch }));
    const invalid = await server.callTool("node_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("node_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      nodeName: NODE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("session_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { userName: "admin" } }));
    const server = createMcpServer(new ServerManagementClient({ fetch }));
    const result = await server.callTool("session_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      nodeName: NODE,
      session: SESSION,
      body: { properties: { retentionPeriod: "Persistent", userName: "admin" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { retentionPeriod: "Persistent", userName: "admin" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });
});
