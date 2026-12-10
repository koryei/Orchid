import { describe, expect, test } from "bun:test";
import { ApiError, DdosProtectionPlanClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  PLAN,
  PLAN_LIST,
  PLAN_NAME,
  PLAN_PATH,
  RESOURCE_GROUP,
  RESOURCE_GROUP_PATH,
  SUBSCRIPTION_PATH,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const PLAN_PARAMS = { resourceGroupName: RESOURCE_GROUP, ddosProtectionPlanName: PLAN_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(6);
  });
});

describe("DdosProtectionPlanClient", () => {
  test("listDdosProtectionPlans hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = new DdosProtectionPlanClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listDdosProtectionPlans();
    expect(result.value?.[0]?.name).toBe(PLAN_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listDdosProtectionPlansByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listDdosProtectionPlansByResourceGroup(RESOURCE_GROUP);
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getDdosProtectionPlan interpolates resource group and plan name", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getDdosProtectionPlan(PLAN_PARAMS);
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(PLAN_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateDdosProtectionPlan sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateDdosProtectionPlan(PLAN_PARAMS, {
      location: "westus",
      properties: { provisioningState: "Succeeded" },
    });
    expect(created.name).toBe(PLAN_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { provisioningState: "Succeeded" },
    });
  });

  test("updateDdosProtectionPlanTags uses PATCH and delete tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PLAN)
    );
    const client = new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateDdosProtectionPlanTags(PLAN_PARAMS, { tags: { tag1: "value1" } });
    expect(updated.location).toBe("westus");
    const deleted = await client.deleteDdosProtectionPlan(PLAN_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDdosProtectionPlan(PLAN_PARAMS)).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries are exhausted and does not retry 404", async () => {
    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const retrying = new DdosProtectionPlanClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying.listDdosProtectionPlans().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);

    const missing = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new DdosProtectionPlanClient({ fetch: missing.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getDdosProtectionPlan(PLAN_PARAMS)).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("blocks path traversal, missing parameters, CRLF headers and non-http base URLs", () => {
    const client = new DdosProtectionPlanClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new DdosProtectionPlanClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/ddosProtectionPlans")).toThrow("Unsupported protocol");
    const headerClient = new DdosProtectionPlanClient({
      subscriptionId: SUB_ID,
      headers: { "X-Test": "evil\r\nInjected: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    return expect(headerClient.listDdosProtectionPlans()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DdosProtectionPlanClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listDdosProtectionPlans({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getDdosProtectionPlan(PLAN_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("ddos_protection_plans_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(PLAN_LIST));
    const tools = createMcpTools(new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_list");
    if (!tool) {
      throw new Error("ddos_protection_plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN_LIST));
  });

  test("ddos_protection_plans_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("ddos_protection_plans_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      ddosProtectionPlanName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ddos_protection_plans_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      ddosProtectionPlanName: PLAN_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update-tags and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PLAN)
    );
    const server = createMcpServer(new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, ddosProtectionPlanName: PLAN_NAME };
    const created = await server.callTool("ddos_protection_plans_create_or_update", {
      ...base,
      ddosProtectionPlan: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PLAN_NAME);
    const updated = await server.callTool("ddos_protection_plans_update_tags", { ...base, tags: { a: "b" } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("ddos_protection_plans_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("resource group listing tool dispatches to the resource group endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const server = createMcpServer(new DdosProtectionPlanClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("ddos_protection_plans_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new DdosProtectionPlanClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-ddosprotectionplan-2018-12-01-swagger"
    );
  });
});
