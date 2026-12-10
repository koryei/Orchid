import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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

const PLAN: DdosProtectionPlan = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/test-plan",
  location: "westus",
  name: "test-plan",
  properties: { provisioningState: "Succeeded", resourceGuid: "guid" },
  type: "Microsoft.Network/ddosProtectionPlans",
};

const PLAN_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}";
const PLAN_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/test-plan";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans",
      `DELETE ${PLAN_TEMPLATE}`,
      `GET ${PLAN_TEMPLATE}`,
      `PATCH ${PLAN_TEMPLATE}`,
      `PUT ${PLAN_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expandPath encodes parameters and rejects missing ones", () => {
    expect(expandPath("/a/{b}/c", { b: "x y" })).toBe("/a/x%20y/c");
    expect(() => expandPath("/a/{b}", {})).toThrow("Missing path parameter: b");
  });
});

describe("OrchidClient", () => {
  test("list sends api-version and the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PLAN] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.list();
    expect(result.value).toEqual([PLAN]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup uses the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.listByResourceGroup({ resourceGroupName: "rg1", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("get returns a decoded plan and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "tok" });
    const plan = await client.get({ resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" });
    expect(plan).toEqual(PLAN);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PLAN_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.createOrUpdate({
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      body: { location: "westus" },
    });
    expect(created).toEqual(PLAN);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PLAN, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const updated = await client.updateTags({
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.delete({ resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    await expect(
      client.get({ resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" })
    ).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.list()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.list()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.list({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/plans")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const injected = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.list({ subscriptionId: "subid" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(6);
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PLAN] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [PLAN] });
    expect(calls).toHaveLength(1);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("ddos_protection_plans_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ddos_protection_plans_get", {
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "test-plan",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create, update and delete handlers reach the right methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PLAN)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const base = { resourceGroupName: "rg1", ddosProtectionPlanName: "test-plan" };
    const created = await server.callTool("ddos_protection_plans_create_or_update", { ...base, body: {} });
    expect(created.isError).toBeUndefined();
    const tagged = await server.callTool("ddos_protection_plans_update_tags", {
      ...base,
      body: { tags: { a: "b" } },
    });
    expect(tagged.isError).toBeUndefined();
    const removed = await server.callTool("ddos_protection_plans_delete", base);
    expect(removed.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
