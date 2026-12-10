import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AppServicePlan,
  type AppServicePlanCollection,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const PLAN: AppServicePlan = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan1",
  kind: "app",
  location: "East US",
  name: "plan1",
  properties: { status: "Ready", reserved: false },
  sku: { capacity: 1, name: "P1", tier: "Premium" },
  type: "Microsoft.Web/serverfarms",
};

const PLAN_COLLECTION: AppServicePlanCollection = { value: [PLAN] };

const BASE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  name: "plan1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(27);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/workers/{workerName}/reboot"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription path with api-version and detailed flag", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: "sub", detailed: true });
    expect(result).toEqual(PLAN_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Web/serverfarms");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(url.searchParams.get("detailed")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    const client = createClient({ fetch });
    await client.listByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg one", name: "plan" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Web/serverfarms"
    );
  });

  test("get sends the bearer token and returns a single plan", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get(BASE);
    expect(result).toEqual(PLAN);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan1"
    );
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const body = { location: "East US", properties: { reserved: false } };
    const { fetch, calls } = mockFetch(() => json({ ...body, id: "id" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({ ...BASE, body });
    expect(result.id).toBe("id");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("update issues PATCH and delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ location: "East US" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.update({ ...BASE, body: { properties: { perSiteScaling: true } } });
    const deleted = await client.delete(BASE);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("hybrid connection and vnet helpers build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { sendKeyName: "key" } }));
    const client = new OrchidClient({ fetch });
    await client.listHybridConnectionKeys({ ...BASE, namespaceName: "ns", relayName: "relay" });
    await client.getVnetGateway({ ...BASE, vnetName: "vnet", gatewayName: "primary" });
    await client.listRoutesForVnet({ ...BASE, vnetName: "vnet" });
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      "POST /subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan1/hybridConnectionNamespaces/ns/relays/relay/listKeys",
      "GET /subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan1/virtualNetworkConnections/vnet/gateways/primary",
      "GET /subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan1/virtualNetworkConnections/vnet/routes",
    ]);
  });

  test("listWebApps forwards the OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listWebApps({ ...BASE, skipToken: "tok", filter: "state eq running", top: "10" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skipToken")).toBe("tok");
    expect(url.searchParams.get("$filter")).toBe("state eq running");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(BASE)).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(BASE).catch((err: unknown) => err);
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
    await expect(client.get(BASE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols for the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Web/serverfarms")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.get(BASE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects empty required path parameters", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch });
    await expect(client.get({ ...BASE, name: "" })).rejects.toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(BASE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_resource_group handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_service_plans_list_by_resource_group");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler(BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN_COLLECTION));
    expect(calls[0]?.method).toBe("GET");
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("app_service_plans_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("app_service_plans_get", BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("app_service_plans_delete", BASE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });

  test("create_or_update tool requires a body and sends PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "created" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingBody = await server.callTool("app_service_plans_create_or_update", BASE);
    expect(missingBody.isError).toBe(true);
    const ok = await server.callTool("app_service_plans_create_or_update", {
      ...BASE,
      body: { location: "East US" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });
});
