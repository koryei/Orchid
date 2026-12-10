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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan",
  kind: "app",
  location: "East US",
  name: "plan",
  properties: { name: "plan", provisioningState: "Succeeded", status: "Ready" },
  sku: { capacity: 1, family: "P", name: "P1", tier: "Premium" },
  type: "Microsoft.Web/serverfarms",
};

const PLAN_COLLECTION: AppServicePlanCollection = { value: [PLAN] };

const FARM = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan";
const FARM_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(29);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/virtualNetworkConnections/{vnetName}/routes/{routeName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/workers/{workerName}/reboot"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription serverfarms path with api-version and detailed", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: "sub", detailed: true });
    expect(result).toEqual(PLAN_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Web/serverfarms");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(url.searchParams.get("detailed")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    const client = createClient({ fetch });
    await client.listByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Web/serverfarms"
    );
  });

  test("get uses GET on the farm path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get({ subscriptionId: "sub", resourceGroupName: "rg", name: "plan" });
    expect(result).toEqual(PLAN);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(FARM);
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      body: PLAN,
    });
    expect(result.name).toBe("plan");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("update issues PATCH and delete tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PLAN) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      body: { properties: { perSiteScaling: true } },
    });
    const removed = await client.delete({ subscriptionId: "sub", resourceGroupName: "rg", name: "plan" });
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("nested hybrid connection and vnet routes build the expected paths", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listHybridConnectionKeys({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      namespaceName: "ns",
      relayName: "relay",
    });
    await client.listRoutesForVnet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      vnetName: "vnet",
    });
    await client.rebootWorker({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      workerName: "RD001",
    });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${FARM}/hybridConnectionNamespaces/ns/relays/relay/listKeys`,
      `GET ${FARM}/virtualNetworkConnections/vnet/routes`,
      `POST ${FARM}/workers/RD001/reboot`,
    ]);
  });

  test("metrics and web apps forward odata query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listMetrics({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      details: true,
      filter: "name.value eq 'CpuTime'",
    });
    await client.listWebApps({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      skipToken: "token",
      top: "10",
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.get("details")).toBe("true");
    expect(first.searchParams.get("$filter")).toBe("name.value eq 'CpuTime'");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.get("$skipToken")).toBe("token");
    expect(second.searchParams.get("$top")).toBe("10");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: "sub", resourceGroupName: "rg", name: "plan" })
    ).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .list({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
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
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/arm" });
    expect(client.buildUrl("/subscriptions/sub").origin).toBe("https://management.azure.com");
    expect(() =>
      client.get({ subscriptionId: "", resourceGroupName: "rg", name: "plan" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects a CRLF sequence in the bearer token", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nvalue", maxRetries: 0 });
    await expect(
      client.get({ subscriptionId: "sub", resourceGroupName: "rg", name: "plan" })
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
    await expect(client.list({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(29);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms");
    expect(keys).toContain(`PUT ${FARM_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("app_service_plans_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_service_plans_list");
    if (!tool) {
      throw new Error("app_service_plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN_COLLECTION));
    expect(calls).toHaveLength(1);
  });

  test("app_service_plans_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("app_service_plans_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("app_service_plans_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("app_service_plans_delete returns null and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("app_service_plans_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });

  test("app_service_plans_update serializes the PATCH response and rejects bad bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("app_service_plans_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      body: { properties: { perSiteScaling: false } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PLAN));
    expect(calls[0]?.method).toBe("PATCH");
    const bad = await server.callTool("app_service_plans_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      body: { sku: { capacity: "one" } },
    });
    expect(bad.isError).toBe(true);
  });

  test("reboot worker and gateway tools route to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ properties: { vpnPackageUri: "https://pkg" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("app_service_plans_reboot_worker", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      workerName: "RD001",
    });
    await server.callTool("app_service_plans_get_vnet_gateway", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "plan",
      vnetName: "vnet",
      gatewayName: "primary",
    });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${FARM}/workers/RD001/reboot`,
      `GET ${FARM}/virtualNetworkConnections/vnet/gateways/primary`,
    ]);
  });
});
