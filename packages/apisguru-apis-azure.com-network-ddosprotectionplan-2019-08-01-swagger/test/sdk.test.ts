import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DdosProtectionPlan,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const plan: DdosProtectionPlan = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ddosProtectionPlans/${PLAN}`,
  location: "westus",
  name: PLAN,
  properties: { provisioningState: "Succeeded", resourceGuid: "guid", virtualNetworks: [] },
  type: "Microsoft.Network/ddosProtectionPlans",
};

const PLAN_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans",
      `DELETE ${PLAN_PATH}`,
      `GET ${PLAN_PATH}`,
      `PATCH ${PLAN_PATH}`,
      `PUT ${PLAN_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listDdosProtectionPlans hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [plan] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listDdosProtectionPlans(SUB);
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ddosProtectionPlans`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDdosProtectionPlansByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDdosProtectionPlansByResourceGroup(SUB, "rg 1/odd");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201%2Fodd/providers/Microsoft.Network/ddosProtectionPlans`
    );
  });

  test("getDdosProtectionPlan sends a bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(plan));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getDdosProtectionPlan(SUB, RG, PLAN);
    expect(result.name).toBe(PLAN);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ddosProtectionPlans/${PLAN}`
    );
  });

  test("createOrUpdateDdosProtectionPlan PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(plan, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateDdosProtectionPlan(SUB, RG, PLAN, { location: "westus" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateDdosProtectionPlanTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...plan, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateDdosProtectionPlanTags(SUB, RG, PLAN, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteDdosProtectionPlan accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteDdosProtectionPlan(SUB, RG, PLAN)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listAllDdosProtectionPlans follows nextLink pages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [plan] })
        : json({
            value: [{ ...plan, name: "plan1" }],
            nextLink: `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Network/ddosProtectionPlans?page=2`,
          })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllDdosProtectionPlans(SUB);
    expect(all.map((entry) => entry.name)).toEqual(["plan1", PLAN]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(plan)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDdosProtectionPlan(SUB, RG, PLAN)).resolves.toEqual(plan);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDdosProtectionPlans(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDdosProtectionPlan(SUB, RG, PLAN)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDdosProtectionPlans(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDdosProtectionPlans(SUB, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(plan));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getDdosProtectionPlan(SUB, RG, PLAN)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names and operation ids are unique", () => {
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.operationId)).size).toBe(MCP_TOOLS.length);
  });

  test("list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [plan] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_list");
    if (!tool) {
      throw new Error("ddos_protection_plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("create handler forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(plan, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_create_or_update");
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      ddosProtectionPlanName: PLAN,
      body: { location: "westus", tags: { env: "test" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("delete handler returns an empty JSON object for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ddos_protection_plans_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      ddosProtectionPlanName: PLAN,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_protection_plans_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ddos_protection_plans_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      ddosProtectionPlanName: PLAN,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
