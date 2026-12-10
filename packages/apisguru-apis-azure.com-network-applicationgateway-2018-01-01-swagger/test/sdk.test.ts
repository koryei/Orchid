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

const GATEWAY_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw";
const scope = { subscriptionId: "subid" };
const groupScope = { subscriptionId: "subid", resourceGroupName: "rg1" };
const gatewayParams = { subscriptionId: "subid", resourceGroupName: "rg1", applicationGatewayName: "appgw" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("ApplicationGateways_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("get builds the resource URL with api-version and bearer auth", async () => {
    const gateway = { id: "gw-id", name: "appgw", properties: { operationalState: "Running" } };
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.get(gatewayParams);
    expect(result).toEqual(gateway);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(GATEWAY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list and listAll target the documented collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list(groupScope);
    await client.listAll(scope);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGateways"
    );
  });

  test("createOrUpdate sends a JSON PUT body and updateTags sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate(gatewayParams, { location: "westus" });
    await client.updateTags(gatewayParams, { tags: { tag1: "value1" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("backendHealth posts with $expand, start and stop post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendHealth({ ...gatewayParams, expand: "BackendAddressPool" });
    await client.start(gatewayParams);
    await client.stop(gatewayParams);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`${GATEWAY_PATH}/backendhealth`);
    expect(first.searchParams.get("$expand")).toBe("BackendAddressPool");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GATEWAY_PATH}/start`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${GATEWAY_PATH}/stop`);
  });

  test("delete resolves without a body and handles the 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.remove(gatewayParams)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("ssl option helpers hit their subscription-level paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listAvailableSslOptions(scope);
    await client.listAvailableSslPredefinedPolicies(scope);
    await client.getSslPredefinedPolicy({ subscriptionId: "subid", predefinedPolicyName: "AppGwSslPolicy20150501" });
    await client.listAvailableWafRuleSets(scope);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies"
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy20150501"
    );
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets"
    );
  });

  test("async tokenProvider is awaited for every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.get(gatewayParams);
    await client.get(gatewayParams);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "appgw" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(gatewayParams)).resolves.toEqual({ name: "appgw" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(gatewayParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.list(groupScope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(gatewayParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(gatewayParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(GATEWAY_PATH)).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      ok.get({ subscriptionId: "", resourceGroupName: "rg1", applicationGatewayName: "appgw" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-evil": "a\r\nb" } });
    await expect(client.get(gatewayParams)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: "appgw" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_get");
    if (!tool) {
      throw new Error("application_gateways_get tool missing");
    }
    const result = await tool.handler(gatewayParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"appgw\"}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", gatewayParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update forwards the body and delete returns an empty object", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "appgw" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("application_gateways_create_or_update", {
      ...gatewayParams,
      body: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    const removed = await server.callTool("application_gateways_delete", gatewayParams);
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("{}");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
