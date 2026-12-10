import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
    calls.push({
      url: url.toString(),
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

const SUB = "subid";
const RG = "rg1";
const GW = "appgw";
const GATEWAY_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways/${GW}`;
const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";

describe("SDK endpoint manifest", () => {
  test("covers all 17 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`PUT ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/backendhealth`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/getBackendHealthOnDemand`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/start`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/stop`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ApplicationGateways_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("get builds the ARM url with api-version, bearer auth and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "secret-token" });
    const result = await client.get(RG, GW);
    expect(result).toEqual({ name: GW });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(GATEWAY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdate sends a JSON body with PUT and explicit subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 201));
    const client = createClient({ fetch });
    const body = { location: "southcentralus", properties: {} };
    const result = await client.createOrUpdate(RG, GW, body, SUB);
    expect(result).toEqual({ name: GW });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("updateTags PATCHes tags and backendHealth forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.updateTags(RG, GW, { tags: { tag1: "value1" } });
    await client.backendHealth(RG, GW, "BackendAddressPool");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe('{"tags":{"tag1":"value1"}}');
    expect(calls[1]?.method).toBe("POST");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`${GATEWAY_PATH}/backendhealth`);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("delete, start and stop resolve undefined on 200/204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteApplicationGateway(RG, GW)).resolves.toBeUndefined();
    await expect(client.start(RG, GW)).resolves.toBeUndefined();
    await expect(client.stop(RG, GW)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST", "POST"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${GATEWAY_PATH}/stop`);
  });

  test("lists available headers, ssl options and predefined policies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("predefinedPolicies/AppGwSslPolicy20150501")
        ? json({ name: "AppGwSslPolicy20150501" })
        : json(["Accept-Charset"])
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listAvailableRequestHeaders()).resolves.toEqual(["Accept-Charset"]);
    await client.listAvailableSslOptions();
    await client.getSslPredefinedPolicy("AppGwSslPolicy20150501");
    const base = `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGatewayAvailable`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}RequestHeaders`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}SslOptions/default`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `${base}SslOptions/default/predefinedPolicies/AppGwSslPolicy20150501`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: GW })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(RG, GW)).resolves.toEqual({ name: GW });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(RG, GW).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.get(RG, GW)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.get(RG, GW)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.get(RG, GW, undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path params and unsupported protocols", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.get("../../etc", GW)).toThrow("Unsafe path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("requires a subscription id", () => {
    const client = new OrchidClient();
    expect(() => client.get(RG, GW)).toThrow("Missing required subscription id");
    expect(client.subscription("explicit")).toBe("explicit");
  });

  test("async token provider is resolved per request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getAccessToken: async () => "dynamic-token",
    });
    await client.listAll();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationGateways`
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_application_gateway handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "get_application_gateway");
    if (!tool) {
      throw new Error("get_application_gateway tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, applicationGatewayName: GW });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${GW}"}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("delete and start handlers report ok for empty responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const del = await server.callTool("delete_application_gateway", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(del.content[0]?.text).toBe("ok");
    const started = await server.callTool("start_application_gateway", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(started.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
  });

  test("validates input and surfaces HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("get_application_gateway", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_application_gateway", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("patch handler forwards tags through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("update_application_gateway_tags", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe('{"tags":{"tag1":"value1"}}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
