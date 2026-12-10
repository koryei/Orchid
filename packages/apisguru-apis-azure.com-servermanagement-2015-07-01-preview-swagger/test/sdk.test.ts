import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GatewayResources,
  type PowerShellCommandResults,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-rg";
const GW = "gateway1";
const NODE_NAME = "node1";
const SESSION_ID = "session1";
const PSSESSION_ID = "pssession1";

const GATEWAY_RESOURCES: GatewayResources = {
  nextLink: "https://management.azure.com/next",
  value: [
    {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ServerManagement/gateways/${GW}`,
      location: "westus",
      name: GW,
      properties: { activeMessageCount: 3, autoUpgrade: "Off", instances: [{ name: "host-1" }] },
      type: "Microsoft.ServerManagement/gateways",
    },
  ],
};

const COMMAND_RESULTS: PowerShellCommandResults = {
  command: "Get-Process",
  completed: true,
  pssession: PSSESSION_ID,
  results: [{ exitCode: 0, message: "ok", value: "chrome" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/invokeCommand"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("gatewayList hits the subscription gateways path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_RESOURCES));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayList({ subscriptionId: SUB });
    expect(result).toEqual(GATEWAY_RESOURCES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.ServerManagement/gateways`);
    expect(url.searchParams.get("api-version")).toBe("2015-07-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gatewayListForResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_RESOURCES));
    const client = createClient({ fetch });
    await client.gatewayListForResourceGroup({ subscriptionId: "sub id", resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub%20id/resourceGroups/${RG}/providers/Microsoft.ServerManagement/gateways`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-07-01-preview");
  });

  test("gatewayGet passes $expand and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW, properties: { autoUpgrade: "On" } }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.gatewayGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      gatewayName: GW,
      expand: "status",
    });
    expect(result.name).toBe(GW);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ServerManagement/gateways/${GW}`
    );
    expect(url.searchParams.get("$expand")).toBe("status");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("gatewayCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 201));
    const client = new OrchidClient({ fetch });
    await client.gatewayCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      gatewayName: GW,
      body: { location: "westus", properties: { autoUpgrade: "Off" }, tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { autoUpgrade: "Off" },
      tags: { env: "test" },
    });
  });

  test("gatewayDelete and gatewayUpgrade tolerate empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: SUB, resourceGroupName: RG, gatewayName: GW };
    expect(await client.gatewayDelete(scope)).toBeUndefined();
    expect(await client.gatewayUpgrade(scope)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/upgradetolatest")).toBe(true);
  });

  test("gatewayGetProfile posts to the profile path", async () => {
    const profile = { environment: "Production", gatewayId: GW, requestQueue: "queue" };
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayGetProfile({ subscriptionId: SUB, resourceGroupName: RG, gatewayName: GW });
    expect(result).toEqual(profile);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/profile")).toBe(true);
  });

  test("nodeCreate issues PUT on the node path with the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NODE_NAME }, 201));
    const client = new OrchidClient({ fetch });
    await client.nodeCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      body: { properties: { connectionName: "myhost.domain.com", userName: "admin" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ServerManagement/nodes/${NODE_NAME}`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { connectionName: "myhost.domain.com", userName: "admin" },
    });
  });

  test("sessionCreate issues PUT on the session path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SESSION_ID }, 201));
    const client = new OrchidClient({ fetch });
    await client.sessionCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
      body: { properties: { userName: "admin" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/sessions/${SESSION_ID}`)).toBe(true);
  });

  test("powerShellInvokeCommand posts the command body and parses results", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMAND_RESULTS));
    const client = new OrchidClient({ fetch });
    const result = await client.powerShellInvokeCommand({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
      pssession: PSSESSION_ID,
      body: { properties: { command: "Get-Process" } },
    });
    expect(result).toEqual(COMMAND_RESULTS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/${PSSESSION_ID}/invokeCommand`)).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { command: "Get-Process" } });
  });

  test("powerShellGetCommandStatus passes $expand=output", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: COMMAND_RESULTS }));
    const client = new OrchidClient({ fetch });
    await client.powerShellGetCommandStatus({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
      pssession: PSSESSION_ID,
      expand: "output",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("output");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY_RESOURCES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.gatewayList({ subscriptionId: SUB })).resolves.toEqual(GATEWAY_RESOURCES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.nodeList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.nodeList({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.nodeList({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ServerManagement/gateways")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.sessionGet({ subscriptionId: SUB, resourceGroupName: RG, nodeName: NODE_NAME, session: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.nodeList({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_create handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_create");
    if (!tool) {
      throw new Error("gateway_create tool missing");
    }
    const invalid = await tool.handler({ subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      gatewayName: GW,
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ name: GW }));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("node_get handler reports HTTP failures with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("node_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("gateway_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GATEWAY_RESOURCES)).fetch }));
    const ok = await server.callTool("gateway_list", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GATEWAY_RESOURCES));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });

  test("power_shell_invoke_command handler posts and serializes results", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMAND_RESULTS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("power_shell_invoke_command", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
      pssession: PSSESSION_ID,
      body: { properties: { command: "Get-Process" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COMMAND_RESULTS));
    expect(calls[0]?.method).toBe("POST");
  });

  test("session_delete handler serializes the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "session_delete");
    if (!tool) {
      throw new Error("session_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
