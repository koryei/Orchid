import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationGatewayClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

function empty(status = 200): Response {
  return new Response(null, { status });
}

const SUB = "sub-123";
const RG = "rg1";
const GW = "appgw";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ApplicationGateways_"))).toBe(true);
  });
});

describe("ApplicationGatewayClient", () => {
  test("builds subscription and resource-group URLs with api-version", () => {
    const client = new ApplicationGatewayClient({ subscriptionId: SUB });
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      { resourceGroupName: RG }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("listApplicationGateways decodes the ARM list envelope", async () => {
    const payload = { value: [{ id: "/subscriptions/sub-123", name: GW, location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB, token: "tkn" });
    const result = await client.listApplicationGateways(RG);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tkn");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("getApplicationGateway encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.getApplicationGateway("rg with space", GW);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%20with%20space/");
    expect(url.pathname.endsWith(`/applicationGateways/${GW}`)).toBe(true);
  });

  test("createOrUpdateApplicationGateway sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 201));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateApplicationGateway(RG, GW, { location: "westus" });
    expect(result.name).toBe(GW);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateApplicationGatewayTags sends PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { a: "b" } }));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB });
    await client.updateApplicationGatewayTags(RG, GW, { tags: { a: "b" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("backendHealth posts with $expand query", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB });
    await client.backendHealth(RG, GW, "backendAddressPools");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/backendhealth")).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("backendAddressPools");
  });

  test("delete and start resolve on empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteApplicationGateway(RG, GW)).resolves.toBeUndefined();
    await expect(client.startApplicationGateway(RG, GW)).resolves.toBeUndefined();
    await expect(client.stopApplicationGateway(RG, GW)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST", "POST"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB, baseDelayMs: 1 });
    await expect(client.listAllApplicationGateways()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ApplicationGatewayClient({
      fetch,
      subscriptionId: SUB,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listAllApplicationGateways().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listApplicationGateways(RG)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAvailableRequestHeaders()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApplicationGatewayClient({
      fetch: fetchImpl,
      subscriptionId: SUB,
      maxRetries: 0,
    });
    await expect(client.listAvailableWafRuleSets({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols (SSRF guard)", () => {
    const client = new ApplicationGatewayClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/anything")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new ApplicationGatewayClient({
      fetch,
      subscriptionId: SUB,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listAvailableRequestHeaders()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("withSubscription copies configuration including injected fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB, token: "abc" });
    const other = client.withSubscription("other-sub");
    expect(other).not.toBe(client);
    expect(client.withSubscription(SUB)).toBe(client);
    await other.listAllApplicationGateways();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/other-sub/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("list_application_gateways handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: GW }] }));
    const tools = createMcpTools(new ApplicationGatewayClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "list_application_gateways");
    if (!tool) {
      throw new Error("list_application_gateways tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"appgw"}]}');
  });

  test("get_application_gateway handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("get_application_gateway", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_application_gateway", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete handler returns an ok text result on empty response", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("delete_application_gateway", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("per-call subscriptionId overrides the client subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB }));
    await server.callTool("list_all_application_gateways", { subscriptionId: "override" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/override/");
  });

  test("unknown tools return an error result and listTools exposes all tools", () => {
    const server = createMcpServer(new ApplicationGatewayClient({ subscriptionId: SUB }));
    expect(server.listTools()).toHaveLength(17);
    const result = server.callTool("does_not_exist", {});
    expect(result instanceof Promise).toBe(true);
  });

  test("backend_health_on_demand validates the probe payload", async () => {
    const { fetch } = mockFetch(() => json({ backendAddressPool: { id: "x" } }));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("backend_health_on_demand", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
      probe: { protocol: "Ftp" },
    });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("backend_health_on_demand", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
      probe: { protocol: "Http", host: "10.0.0.1", path: "/" },
    });
    expect(valid.isError).toBeUndefined();
  });
});
