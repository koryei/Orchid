import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const PLAN = "test-plan";
const PLAN_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ddosProtectionPlans/${PLAN}`;

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}"
    );
    expect(keys).toContain("DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}");
    expect(keys).toContain("PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}");
  });
});

describe("OrchidClient", () => {
  test("list sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: PLAN_PATH, name: PLAN, location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.list(SUB)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ddosProtectionPlans`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listByResourceGroup(RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ddosProtectionPlans`
    );
  });

  test("get resolves a single plan by name", async () => {
    const plan = { id: PLAN_PATH, name: PLAN, properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(plan));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.get({ resourceGroupName: RG, ddosProtectionPlanName: PLAN });
    expect(result.name).toBe(PLAN);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PLAN_PATH);
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const body = { location: "westus", properties: { virtualNetworks: [] } };
    const { fetch, calls } = mockFetch(() => json({ id: PLAN_PATH, name: PLAN }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdate({ resourceGroupName: RG, ddosProtectionPlanName: PLAN }, body);
    expect(result.name).toBe(PLAN);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PLAN_PATH, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.updateTags(
      { resourceGroupName: RG, ddosProtectionPlanName: PLAN },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete accepts 202 and 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.delete({ resourceGroupName: RG, ddosProtectionPlanName: PLAN })).resolves.toBeUndefined();
    await expect(client.delete({ resourceGroupName: RG, ddosProtectionPlanName: PLAN })).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(PLAN_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.list(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, traversal segments and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/x/providers/Microsoft.Network/ddosProtectionPlans"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => client.get({ resourceGroupName: "../etc", ddosProtectionPlanName: PLAN })).toThrow(
      "Unsafe path parameter"
    );
    const anonymous = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => anonymous.list()).toThrow("subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PLAN }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_get");
    if (!tool) {
      throw new Error("ddos_protection_plans_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, ddosProtectionPlanName: PLAN });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: PLAN }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PLAN_PATH);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("ddos_protection_plans_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("ddos_protection_plans_create_or_update", {
      resourceGroupName: RG,
      ddosProtectionPlanName: PLAN,
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler calls the SDK and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("ddos_protection_plans_delete", {
      resourceGroupName: RG,
      ddosProtectionPlanName: PLAN,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
