import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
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

const SUB = "sub-123";
const RG = "rg-net";
const GW = "myGateway";

const gatewayPayload: ApplicationGateway = {
  id: "/subscriptions/sub-123/resourceGroups/rg-net/providers/Microsoft.Network/applicationGateways/myGateway",
  location: "westus",
  name: GW,
  properties: { provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAvailableSslOptions hits the SSL options path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default", properties: { defaultPolicy: "AppGwSslPolicy20150501" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableSslOptions({ subscriptionId: SUB });
    expect(result.name).toBe("default");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSslPredefinedPolicy encodes the policy name segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AppGwSslPolicy20150501" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const policy = await client.getSslPredefinedPolicy({ predefinedPolicyName: "App Gw/2017" });
    expect(policy.name).toBe("AppGwSslPolicy20150501");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/predefinedPolicies/App%20Gw%2F2017")).toBe(true);
    expect(url.pathname.startsWith("/subscriptions/sub-123/")).toBe(true);
  });

  test("createOrUpdateApplicationGateway sends PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(gatewayPayload, 201));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const created = await client.createOrUpdateApplicationGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { location: "westus", properties: { sku: { name: "Standard_Medium" } } },
      apiVersion: "2019-01-01",
    });
    expect(created.name).toBe(GW);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { sku: { name: "Standard_Medium" } },
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("backendHealth posts with the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [{ provisioningState: "Succeeded" }] }, 202));
    const client = new OrchidClient({ fetch });
    const health = await client.backendHealth({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      expand: "BackendAddressPool,BackendHttpSettings",
    });
    expect(health.backendAddressPools).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways/${GW}/backendhealth`
    );
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
    expect(calls[0]?.method).toBe("POST");
  });

  test("delete, start and stop tolerate empty responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const params = { subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW };
    await expect(client.deleteApplicationGateway(params)).resolves.toBeUndefined();
    await expect(client.startApplicationGateway(params)).resolves.toBeUndefined();
    await expect(client.stopApplicationGateway(params)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST", "POST"]);
    expect(calls[1]?.url.endsWith("/start?api-version=2017-08-01")).toBe(true);
    expect(calls[2]?.url.endsWith("/stop?api-version=2017-08-01")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [], nextLink: undefined })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllApplicationGateways({ subscriptionId: SUB })).resolves.toEqual({
      value: [],
      nextLink: undefined,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApplicationGateways({ subscriptionId: SUB, resourceGroupName: RG }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAvailableWafRuleSets({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getApplicationGateway({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW }))
      .rejects.toThrow("Malformed JSON response");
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
      client.listAvailableSslPredefinedPolicies({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient();
    expect(() => noSub.listAllApplicationGateways({ subscriptionId: "" })).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(gatewayPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_get");
    if (!tool) {
      throw new Error("application_gateways_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(GW);
    expect(calls).toHaveLength(1);
  });

  test("create_or_update handler forwards the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(gatewayPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_gateways_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { location: "westus", properties: { sslPolicy: { policyType: "Predefined" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { sslPolicy: { policyType: "Predefined" } },
    });
  });

  test("start handler reports success and validates input", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_gateways_start", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ started: true, applicationGatewayName: GW });
    const invalid = await server.callTool("application_gateways_start", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
  });

  test("HTTP failures are surfaced as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("application_gateways_stop", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
