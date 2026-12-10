import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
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

const GATEWAY: JsonObject = {
  name: "AppGw",
  type: "Microsoft.Network/applicationGateways",
  location: "westus",
  properties: { operationalState: "Running", provisioningState: "Succeeded" },
};

const SUB = "subid";
const RG = "rg1";
const NAME = "AppGw";
const NS = "/providers/Microsoft.Network";
const COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}${NS}/applicationGateways`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways"
    );
    expect(keys).toContain(
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${NS}/applicationGateways/{applicationGatewayName}`
    );
    expect(keys).toContain(
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${NS}/applicationGateways/{applicationGatewayName}`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${NS}/applicationGateways/{applicationGatewayName}/backendhealth`
    );
    expect(
      SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("ApplicationGateways_"))
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApplicationGateways builds the resource group path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [GATEWAY] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listApplicationGateways({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result).toEqual({ value: [GATEWAY] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApplicationGateway encodes path segments and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = createClient({ fetch });
    const result = await client.getApplicationGateway({
      subscriptionId: "sub/1",
      resourceGroupName: "rg one",
      applicationGatewayName: "gw#1",
      apiVersion: "2018-01-01",
    });
    expect(result.name).toBe("AppGw");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub%2F1/resourceGroups/rg%20one${NS}/applicationGateways/gw%231`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("createOrUpdateApplicationGateway sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateApplicationGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
      body: GATEWAY,
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GATEWAY);
  });

  test("updateApplicationGatewayTags sends PATCH with the tags object", async () => {
    const tagged: JsonObject = { ...GATEWAY, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.updateApplicationGatewayTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteApplicationGateway tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteApplicationGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
    });
    expect(result).toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("backendHealth posts with $expand and start/stop post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendHealth({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
      expand: "BackendAddressPool,BackendHttpSettings",
    });
    await client.startApplicationGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
    });
    await client.stopApplicationGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
    });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    const health = new URL(calls[0]?.url ?? "");
    expect(health.pathname).toBe(`${COLLECTION}/${NAME}/backendhealth`);
    expect(health.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${COLLECTION}/${NAME}/start`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${COLLECTION}/${NAME}/stop`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllApplicationGateways({ subscriptionId: SUB })).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAvailableWafRuleSets({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAvailableSslOptions({ subscriptionId: SUB })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAvailableSslPredefinedPolicies({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() =>
      client.getSslPredefinedPolicy({ subscriptionId: SUB, predefinedPolicyName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(
      client.listApplicationGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllApplicationGateways({ subscriptionId: SUB, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${NS}/applicationGateways/{applicationGatewayName}/start`
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("application_gateways_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [GATEWAY] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list");
    if (!tool) {
      throw new Error("application_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [GATEWAY] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COLLECTION);
  });

  test("application_gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("application_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("application_gateways_stop succeeds, unknown tools error, listTools is complete", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_gateways_stop", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION}/${NAME}/stop`);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("application_gateways_delete handler deletes and serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_delete");
    if (!tool) {
      throw new Error("application_gateways_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
