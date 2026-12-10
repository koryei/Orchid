import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DdosProtectionPlan,
  type DdosProtectionPlanListResult,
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

const PLAN: DdosProtectionPlan = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/test-plan",
  location: "westus",
  name: "test-plan",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
    virtualNetworks: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet" }],
  },
  type: "Microsoft.Network/ddosProtectionPlans",
};

const PLAN_LIST: DdosProtectionPlanListResult = { value: [PLAN] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("ddosProtectionPlansList hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansList({ subscriptionId: "subid" });
    expect(result).toEqual(PLAN_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("ddosProtectionPlansListByResourceGroup encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = createClient({ fetch });
    const result = await client.ddosProtectionPlansListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
    });
    expect(result).toEqual(PLAN_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/ddosProtectionPlans"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("ddosProtectionPlansGet uses GET on the plan path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.ddosProtectionPlansGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      apiVersion: "2018-02-01",
    });
    expect(result).toEqual(PLAN);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/test-plan"
    );
  });

  test("ddosProtectionPlansCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      body: { location: "westus" },
    });
    expect(result.name).toBe("test-plan");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("ddosProtectionPlansDelete issues DELETE and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.ddosProtectionPlansGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        ddosProtectionPlanName: "test-plan",
      })
    ).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .ddosProtectionPlansList({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.ddosProtectionPlansList({ subscriptionId: "subid" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ddosProtectionPlansList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans")
    ).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.ddosProtectionPlansList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({ headers: { "X-Test": "bad\r\nvalue" }, fetch: async () => json({}) });
    return expect(
      crlfClient.ddosProtectionPlansList({ subscriptionId: "subid" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
      client.ddosProtectionPlansList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ddos_protection_plans_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PLAN_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_list");
    if (!tool) {
      throw new Error("ddos_protection_plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN_LIST));
  });

  test("ddos_protection_plans_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_protection_plans_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("ddos_protection_plans_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("ddos_protection_plans_create_or_update returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PLAN, 201)).fetch }));
    const ok = await server.callTool("ddos_protection_plans_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PLAN));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("ddos_protection_plans_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_delete");
    if (!tool) {
      throw new Error("ddos_protection_plans_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("ddos_protection_plans_list_by_resource_group handler reaches the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ddos_protection_plans_list_by_resource_group", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans"
    );
  });
});
