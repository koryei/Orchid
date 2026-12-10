import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PlanClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Plan,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "plans";
const PLAN_NAME = "testplan";
const PLAN_PATH = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Subscriptions.Admin/plans`;

const samplePlan: Plan = {
  id: `${PLAN_PATH}/${PLAN_NAME}`,
  location: "local",
  name: PLAN_NAME,
  properties: {
    displayName: "TestPlan",
    name: PLAN_NAME,
    quotaIds: [`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute.Admin/locations/local/quotas/Default Quota`],
    subscriptionCount: 0,
  },
  type: "Microsoft.Subscriptions.Admin/plans",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/plans`,
      `GET ${PLAN_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}`,
      `DELETE ${PLAN_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{plan}`,
      `GET ${PLAN_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{plan}`,
      `PUT ${PLAN_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{plan}`,
      `GET ${PLAN_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{plan}/metricDefinitions`,
      `GET ${PLAN_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}/{plan}/metrics`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PlanClient", () => {
  test("listAllPlans targets the admin management host with api-version and decodes JSON", async () => {
    const payload = { value: [samplePlan], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PlanClient({ fetch, token: "secret-token" });
    const result = await client.listAllPlans(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Subscriptions.Admin/plans`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listPlans scopes to the resource group", async () => {
    const payload = { value: [samplePlan] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.listPlans(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PLAN_PATH);
  });

  test("createOrUpdatePlan sends a JSON body and returns the created plan", async () => {
    const body: Plan = { location: "local", properties: { displayName: "testplans" } };
    const { fetch, calls } = mockFetch(() => json(samplePlan, 201));
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdatePlan(SUBSCRIPTION, RESOURCE_GROUP, PLAN_NAME, body)
    ).resolves.toEqual(samplePlan);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PLAN_PATH}/${PLAN_NAME}`);
  });

  test("getPlan and deletePlan resolve to the plan resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(samplePlan) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.getPlan(SUBSCRIPTION, RESOURCE_GROUP, PLAN_NAME)).resolves.toEqual(samplePlan);
    await expect(client.deletePlan(SUBSCRIPTION, RESOURCE_GROUP, PLAN_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PLAN_PATH}/${PLAN_NAME}`);
  });

  test("listMetricDefinitions and listMetrics hit their sub-resources", async () => {
    const definitions = { value: [{ name: "cpu", unit: "Count" }] };
    const metrics = { value: [{ metricUnit: "Count", timeGrain: "PT1H" }] };
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/metrics") ? metrics : definitions)
    );
    const client = createClient({ fetch });
    await expect(client.listMetricDefinitions(SUBSCRIPTION, RESOURCE_GROUP, PLAN_NAME)).resolves.toEqual(
      definitions
    );
    await expect(client.listMetrics(SUBSCRIPTION, RESOURCE_GROUP, PLAN_NAME)).resolves.toEqual(metrics);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PLAN_PATH}/${PLAN_NAME}/metricDefinitions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PLAN_PATH}/${PLAN_NAME}/metrics`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const plans = { value: [samplePlan] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(plans)
    );
    const client = new PlanClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPlans(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(plans);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PlanClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAllPlans(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new PlanClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPlan(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PlanClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAllPlans(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new PlanClient({ baseUrl: "ftp://example.test" }).buildUrl("/plans")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("plans_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [samplePlan] }));
    const tools = createMcpTools(new PlanClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "plans_list");
    if (!tool) {
      throw new Error("plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [samplePlan] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PLAN_PATH);
  });

  test("plans_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PlanClient({ fetch }));
    const invalid = await server.callTool("plans_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP, plan: PLAN_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("plans_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      plan: PLAN_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("plans_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePlan, 201));
    const server = createMcpServer(new PlanClient({ fetch }));
    const result = await server.callTool("plans_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      plan: PLAN_NAME,
      body: { properties: { displayName: "testplans" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "testplans" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
