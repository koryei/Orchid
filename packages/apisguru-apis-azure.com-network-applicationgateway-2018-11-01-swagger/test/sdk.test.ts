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

const SUB = "subid";
const RG = "rg1";
const GW = "appgw";
const GATEWAY_PARAMS = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  applicationGatewayName: GW,
};
const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";
const GATEWAY_URL = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways/${GW}`;

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/backendhealth`);
    expect(keys).toContain(`DELETE ${GATEWAY_TEMPLATE}`);
    expect(new Set(keys).size).toBe(16);
  });
});

describe("OrchidClient", () => {
  test("list hits the resource-group collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: GW }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe(GW);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: GATEWAY_URL, name: GW }));
    const client = createClient({ fetch, token: "secret-token" });
    const gateway = await client.get({
      subscriptionId: SUB,
      resourceGroupName: "rg 1",
      applicationGatewayName: GW,
    });
    expect(gateway.name).toBe(GW);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%201/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdate sends a JSON PUT body and updateTags a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate(GATEWAY_PARAMS, { location: "westus", tags: { a: "b" } });
    await client.updateTags(GATEWAY_PARAMS, { tags: { c: "d" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { a: "b" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { c: "d" } });
  });

  test("backendHealth forwards expand and lifecycle calls resolve with no body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ backendAddressPools: [] }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.backendHealth(GATEWAY_PARAMS, { expand: "BackendAddressPool" });
    await expect(client.start(GATEWAY_PARAMS)).resolves.toBeUndefined();
    await expect(client.stop(GATEWAY_PARAMS)).resolves.toBeUndefined();
    await expect(client.delete(GATEWAY_PARAMS)).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GATEWAY_URL}/backendhealth`);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool");
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST", "POST", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["Accept"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAvailableRequestHeaders({ subscriptionId: SUB })).resolves.toEqual([
      "Accept",
    ]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAvailableWafRuleSets({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    await expect(
      new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 }).listAll({ subscriptionId: SUB })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 }).listAvailableSslOptions({
        subscriptionId: SUB,
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch }).get({
        subscriptionId: SUB,
        resourceGroupName: RG,
        applicationGatewayName: "",
      })
    ).rejects.toThrow("Missing path parameter: applicationGatewayName");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain(`PUT ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/start`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_get");
    if (!tool) {
      throw new Error("application_gateways_get tool missing");
    }
    const result = await tool.handler(GATEWAY_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"appgw"}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("predefined policy tool interpolates the policy name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AppGwSslPolicy20150501" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "application_gateways_get_ssl_predefined_policy"
    );
    if (!tool) {
      throw new Error("policy tool missing");
    }
    await tool.handler({ subscriptionId: SUB, predefinedPolicyName: "AppGwSslPolicy20150501" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/predefinedPolicies/AppGwSslPolicy20150501")).toBe(true);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_delete", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_delete", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
