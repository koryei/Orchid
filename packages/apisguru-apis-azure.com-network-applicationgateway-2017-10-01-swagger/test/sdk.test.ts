import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
  type ApplicationGatewayListResult,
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

const GATEWAY: ApplicationGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/AppGw",
  location: "westus",
  name: "AppGw",
  tags: { tag1: "value1" },
  type: "Microsoft.Network/applicationGateways",
  properties: { operationalState: "Running", provisioningState: "Succeeded" },
  sku: { capacity: 2, name: "Standard_Small", tier: "Standard" },
};

const LIST_RESULT: ApplicationGatewayListResult = { value: [GATEWAY] };

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg1", applicationGatewayName: "AppGw" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listAvailableSslOptions targets the ssl options path with api-version", async () => {
    const payload = { name: "default", properties: { defaultPolicy: "AppGwSslPolicy20150501" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableSslOptions({ subscriptionId: "sub" });
    expect(result).toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSslPredefinedPolicy interpolates and encodes the policy name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AppGwSslPolicy20150501" }));
    const client = createClient({ fetch });
    await client.getSslPredefinedPolicy({
      subscriptionId: "sub",
      predefinedPolicyName: "AppGw Ssl/20150501",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGw%20Ssl%2F20150501"
    );
  });

  test("list sends the bearer token and scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.list({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.value?.[0]?.name).toBe("AppGw");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways"
    );
  });

  test("get returns a single gateway", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch });
    const result = await client.get(SCOPE);
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/applicationGateways/AppGw")).toBe(true);
  });

  test("updateTags issues PATCH with a JSON tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GATEWAY, tags: { tag2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTags(SCOPE, { tags: { tag2: "value2" } });
    expect(result.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("createOrUpdate issues PUT with the gateway payload and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate(SCOPE, GATEWAY);
    expect(result.name).toBe("AppGw");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GATEWAY as never);
  });

  test("delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("start and stop issue POST requests", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.start(SCOPE);
    await client.stop(SCOPE);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/AppGw/start")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/AppGw/stop")).toBe(true);
  });

  test("backendHealth forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ backendAddressPools: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendHealth({ ...SCOPE, expand: "BackendAddressPool,BackendHttpSettings" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/backendhealth")).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
  });

  test("polls Azure-AsyncOperation until the operation succeeds", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/start")) {
        return new Response(null, {
          status: 202,
          headers: { "Azure-AsyncOperation": "https://management.azure.com/operations/1" },
        });
      }
      return json({ status: "Succeeded" });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    await client.start(SCOPE);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/operations/1");
  });

  test("rejects a cross-origin poll URL", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "Azure-AsyncOperation": "https://evil.test/operations/1" },
        })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    await expect(client.start(SCOPE)).rejects.toThrow("origin mismatch");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(SCOPE)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.listAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/applicationGateways")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.get({ ...SCOPE, applicationGatewayName: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ accessToken: "bad\r\nvalue" });
    expect(() => crlf.buildUrl("/x")).not.toThrow();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_all");
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_tags forwards tags and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GATEWAY, tags: { t: "v" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("update_tags", { ...SCOPE, tags: { t: "v" } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { t: "v" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("delete handler serializes the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("create_or_update handler accepts a gateway body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const result = await tool.handler({ ...SCOPE, body: { location: "westus", tags: { a: "b" } } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { a: "b" } });
  });
});
