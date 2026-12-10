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

const SUB = { subscriptionId: "subid" };
const GROUP = { ...SUB, resourceGroupName: "rg1" };
const GATEWAY = { ...GROUP, applicationGatewayName: "gw1" };
const GROUP_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways";
const GATEWAY_PATH = `${GROUP_PATH}/gw1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationGatewaysListAvailableWafRuleSets targets the subscription WAF path", async () => {
    const payload = { value: [{ name: "OWASP", properties: { ruleSetVersion: "3.0" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.applicationGatewaysListAvailableWafRuleSets()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationGatewaysListAll decodes the list result", async () => {
    const payload = { value: [{ name: "gw1", location: "westus" }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await expect(client.applicationGatewaysListAll()).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGateways"
    );
  });

  test("applicationGatewaysList forwards the resource group and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.applicationGatewaysList(GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("applicationGatewaysGet encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "gw1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await expect(client.applicationGatewaysGet(GATEWAY)).resolves.toEqual({ name: "gw1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(GATEWAY_PATH);
  });

  test("applicationGatewaysCreateOrUpdate sends a JSON body", async () => {
    const body = { location: "westus", properties: { sku: { name: "Standard_Small" } } };
    const { fetch, calls } = mockFetch(() => json({ name: "gw1", ...body }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysCreateOrUpdate({ ...GATEWAY, body });
    expect(result.name).toBe("gw1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("applicationGatewaysDelete resolves for 202 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.applicationGatewaysDelete(GATEWAY)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("applicationGatewaysBackendHealth posts with the $expand query", async () => {
    const payload = { backendAddressPools: [{ backendAddressPool: { name: "pool1" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.applicationGatewaysBackendHealth({ ...GATEWAY, expand: "BackendAddressPool" })
    ).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GATEWAY_PATH}/backendhealth`);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("applicationGatewaysStart and Stop hit their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.applicationGatewaysStart(GATEWAY)).resolves.toBeUndefined();
    await expect(client.applicationGatewaysStop(GATEWAY)).resolves.toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${GATEWAY_PATH}/start`,
      `${GATEWAY_PATH}/stop`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationGatewaysList(GROUP)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.applicationGatewaysGet(GATEWAY).catch((err: unknown) => err);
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
    await expect(client.applicationGatewaysListAll(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationGatewaysListAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("anchors every URL to the configured origin and validates path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/applicationGateways")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/applicationGateways", {
        subscriptionId: "",
      })
    ).toThrow("Missing path parameter: subscriptionId");
    expect(httpClient.buildUrl("https://evil.test/subscriptions").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.applicationGatewaysListAll()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.applicationGatewaysListAll(SUB, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("application_gateways_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "gw1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list");
    if (!tool) {
      throw new Error("application_gateways_list tool missing");
    }
    const result = await tool.handler(GROUP);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
  });

  test("create_or_update validates its input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_create_or_update", {
      ...GATEWAY,
      body: { unexpected: true },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_create_or_update", {
      ...GATEWAY,
      body: { location: "westus", properties: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("start, stop and delete handlers return acknowledgements", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("application_gateways_start", GATEWAY)).content[0]?.text).toBe(
      "started"
    );
    expect((await server.callTool("application_gateways_stop", GATEWAY)).content[0]?.text).toBe(
      "stopped"
    );
    expect((await server.callTool("application_gateways_delete", GATEWAY)).content[0]?.text).toBe(
      "deleted"
    );
    expect(calls).toHaveLength(3);
  });

  test("backend health handler forwards the expand option", async () => {
    const payload = { backendAddressPools: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_gateways_backend_health", {
      ...GATEWAY,
      expand: "BackendAddressPool",
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
