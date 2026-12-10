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

const PLAN = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/test-plan",
  location: "westus",
  name: "test-plan",
  properties: { provisioningState: "Succeeded", resourceGuid: "guid", virtualNetworks: [] },
  type: "Microsoft.Network/ddosProtectionPlans",
};

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";
const RG_COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans";
const ITEM_TEMPLATE = `${RG_COLLECTION_TEMPLATE}/{ddosProtectionPlanName}`;
const ITEM_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/test-plan";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${RG_COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PLAN] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.list();
    expect(result.value).toEqual([PLAN]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup encodes the resource group path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.listByResourceGroup({ resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/ddosProtectionPlans"
    );
  });

  test("get sends the bearer token and returns a plan", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-123" });
    const plan = await client.get({ resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" });
    expect(plan).toEqual(PLAN);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.createOrUpdate(
      { resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" },
      { location: "westus" }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateTags PATCHes tags and delete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...PLAN, tags: { tag1: "value1" } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const params = { resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" };
    const patched = await client.updateTags(params, { tags: { tag1: "value1" } });
    expect(patched.tags).toEqual({ tag1: "value1" });
    await expect(client.delete(params)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: "subid" });
    await expect(client.list()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: "subid" });
    const error = await client.list().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, subscriptionId: "subid" });
    await expect(client.list()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "subid" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "subid" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects missing path params, traversal segments and unsafe base URLs", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.expandPath("/a/{b}", {})).toThrow("Missing path parameter");
    expect(() => client.expandPath("/a/{b}", { b: "" })).toThrow("Path parameter must not be empty");
    expect(() =>
      client.get({ resourceGroupName: "../evil", ddosProtectionPlanName: "plan" })
    ).toThrow("Invalid path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_get");
    if (!tool) {
      throw new Error("ddos_protection_plans_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PLAN);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("ddos_protection_plans_list_by_resource_group", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ddos_protection_plans_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update and update_tags forward bodies to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const created = await server.callTool("ddos_protection_plans_create_or_update", {
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      location: "westus",
    });
    expect(created.isError).toBeUndefined();
    const tagged = await server.callTool("ddos_protection_plans_update_tags", {
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      tags: { env: "test" },
    });
    expect(tagged.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
