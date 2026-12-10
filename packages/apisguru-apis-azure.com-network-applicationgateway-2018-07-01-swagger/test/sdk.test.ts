import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const empty = (status: number): Response => new Response(null, { status });

const sub = "sub-id";
const rg = "rg1";
const gw = "appgw";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`);
    expect(keys).toContain(`POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("ApplicationGateways_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAvailableSslOptions targets the subscription ssl options path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableSslOptions(sub);
    expect(result).toEqual({ name: "default" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${sub}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSslPredefinedPolicy encodes the policy name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AppGwSslPolicy20150501" }));
    const client = createClient({ fetch });
    await client.getSslPredefinedPolicy(sub, "AppGw Ssl/20150501");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/predefinedPolicies/AppGw%20Ssl%2F20150501")).toBe(true);
  });

  test("sends the bearer token and api-version for gateway reads", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: gw }));
    const client = new OrchidClient({ fetch, accessToken: "token-1", apiVersion: "2018-07-01" });
    const gateway = await client.get(sub, rg, gw);
    expect(gateway).toEqual({ name: gw });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network/applicationGateways/${gw}`
    );
  });

  test("createOrUpdate and updateTags send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate(sub, rg, gw, { location: "westus" });
    await client.updateTags(sub, rg, gw, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.body).toBe(JSON.stringify({ tags: { env: "test" } }));
  });

  test("backendHealth posts with the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendHealth(sub, rg, gw, { expand: "BackendAddressPool,BackendHttpSettings" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith(`/${gw}/backendhealth`)).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
  });

  test("start, stop and delete tolerate empty 202/204 responses", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new OrchidClient({ fetch });
    await expect(client.start(sub, rg, gw)).resolves.toBeUndefined();
    await expect(client.stop(sub, rg, gw)).resolves.toBeUndefined();
    await expect(client.delete(sub, rg, gw)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "DELETE"]);
    expect(calls[0]?.url.endsWith("/start?api-version=2018-07-01")).toBe(true);
    expect(calls[2]?.url.includes("/stop")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll(sub)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(sub, rg).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAvailableWafRuleSets(sub)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAvailableSslPredefinedPolicies(sub)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects empty path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.get("", rg, gw)).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_application_gateways_in_resource_group executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: gw }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_application_gateways_in_resource_group");
    if (!tool) {
      throw new Error("list_application_gateways_in_resource_group tool missing");
    }
    const result = await tool.handler({ subscriptionId: sub, resourceGroupName: rg });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: gw }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(`/resourceGroups/${rg}/`);
  });

  test("delete_application_gateway validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("delete_application_gateway", { subscriptionId: sub });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("delete_application_gateway", {
      subscriptionId: sub,
      resourceGroupName: rg,
      applicationGatewayName: gw,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("start_application_gateway returns a null payload on success", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("start_application_gateway", {
      subscriptionId: sub,
      resourceGroupName: rg,
      applicationGatewayName: gw,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
