import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SUB_ID = "sub-1234";
const RESOURCE_GROUP = "ml-rg";
const PLAN_NAME = "plan-a";
const ASSOCIATION_NAME = "assoc-1";

const PLAN_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}`;
const ASSOCIATION_TEMPLATE = `${PLAN_TEMPLATE}/commitmentAssociations/{commitmentAssociationName}`;

const PLAN_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearning/commitmentPlans/${PLAN_NAME}`;
const ASSOCIATION_PATH = `${PLAN_PATH}/commitmentAssociations/${ASSOCIATION_NAME}`;

const PLAN = {
  id: PLAN_PATH,
  name: PLAN_NAME,
  location: "westus",
  type: "Microsoft.MachineLearning/commitmentPlans",
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  properties: { chargeForPlan: true, maxAssociationLimit: 25, maxCapacityLimit: 10 },
};

const ASSOCIATION = {
  id: ASSOCIATION_PATH,
  name: ASSOCIATION_NAME,
  location: "westus",
  type: "Microsoft.MachineLearning/commitmentPlans/commitmentAssociations",
  properties: { associatedResourceId: "/subscriptions/sub-1234/webservices/ws", commitmentPlanId: PLAN_PATH },
};

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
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

const PLAN_PARAMS = { resourceGroupName: RESOURCE_GROUP, commitmentPlanName: PLAN_NAME } as const;
const ASSOCIATION_PARAMS = { ...PLAN_PARAMS, commitmentAssociationName: ASSOCIATION_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /providers/Microsoft.MachineLearning/operations");
    expect(keys).toContain(`GET ${PLAN_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${PLAN_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${PLAN_TEMPLATE}`);
    expect(keys).toContain(`PUT ${PLAN_TEMPLATE}`);
    expect(keys).toContain(`POST ${ASSOCIATION_TEMPLATE}/move`);
    expect(keys).toContain(`GET ${PLAN_TEMPLATE}/usageHistory`);
    expect(new Set(keys).size).toBe(12);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("OrchidClient", () => {
  test("listCommitmentPlans hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PLAN] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listCommitmentPlans();
    expect(result.value?.[0]?.name).toBe(PLAN_NAME);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearning/commitmentPlans`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-05-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listOperations and listSkus read the provider and SKU collections", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations")
        ? json({ value: [{ name: "Microsoft.MachineLearning/commitmentPlans/read" }] })
        : json({ value: [{ name: "S1", tier: "Standard", locations: ["westus"] }] })
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const operations = await client.listOperations();
    expect(operations.value?.[0]?.name).toContain("commitmentPlans");
    const skus = await client.listSkus();
    expect(skus.value?.[0]?.tier).toBe("Standard");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.MachineLearning/operations",
      `/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearning/skus`,
    ]);
  });

  test("listCommitmentPlansInResourceGroup forwards the skip token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PLAN], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listCommitmentPlansInResourceGroup(RESOURCE_GROUP, { skipToken: "tok" });
    expect(result.nextLink).toBe("https://next");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearning/commitmentPlans`
    );
    expect(calls[0]?.url.searchParams.get("$skipToken")).toBe("tok");
  });

  test("getCommitmentPlan interpolates the plan name and returns typed properties", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const plan = await client.getCommitmentPlan(PLAN_PARAMS);
    expect(plan.sku).toEqual({ name: "S1", tier: "Standard", capacity: 1 });
    expect(plan.properties?.maxAssociationLimit).toBe(25);
    expect(calls[0]?.url.pathname).toBe(PLAN_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateCommitmentPlan sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateCommitmentPlan(PLAN_PARAMS, {
      location: "westus",
      sku: { name: "S1" },
    });
    expect(created.name).toBe(PLAN_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "S1" } });
  });

  test("patchCommitmentPlan uses PATCH and removeCommitmentPlan tolerates 200 with no body", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const patched = await client.patchCommitmentPlan(PLAN_PARAMS, { tags: { env: "test" } });
    expect(patched.location).toBe("westus");
    const removed = await client.removeCommitmentPlan(PLAN_PARAMS);
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("association list, get and move reach the child paths", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "POST"
        ? json(ASSOCIATION)
        : url.pathname.endsWith("commitmentAssociations")
          ? json({ value: [ASSOCIATION] })
          : json(ASSOCIATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listCommitmentAssociations(PLAN_PARAMS);
    expect(list.value).toHaveLength(1);
    const one = await client.getCommitmentAssociation(ASSOCIATION_PARAMS);
    expect(one.properties?.commitmentPlanId).toBe(PLAN_PATH);
    const moved = await client.moveCommitmentAssociation(ASSOCIATION_PARAMS, { destinationPlanId: "/plans/b" });
    expect(moved.name).toBe(ASSOCIATION_NAME);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PLAN_PATH}/commitmentAssociations`,
      `GET ${ASSOCIATION_PATH}`,
      `POST ${ASSOCIATION_PATH}/move`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ destinationPlanId: "/plans/b" });
  });

  test("listUsageHistory returns a page of usage records", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ usageDate: "2024-01-01T00:00:00Z", usage: { compute: 3.5 } }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const history = await client.listUsageHistory(PLAN_PARAMS);
    expect(history.value?.[0]?.usage?.compute).toBe(3.5);
    expect(calls[0]?.url.pathname).toBe(`${PLAN_PATH}/usageHistory`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCommitmentPlan(PLAN_PARAMS)).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSkus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCommitmentPlan(PLAN_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listCommitmentPlans()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => fileClient.buildUrl("/commitmentPlans")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences in injected headers", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(client.getCommitmentPlan(PLAN_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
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
    await client.getCommitmentPlan(PLAN_PARAMS);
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

  test("commitment_plans_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "commitment_plans_get");
    if (!tool) {
      throw new Error("commitment_plans_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      commitmentPlanName: PLAN_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("commitment_plans_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      commitmentPlanName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("commitment_plans_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      commitmentPlanName: PLAN_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, patch and remove tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PLAN)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, commitmentPlanName: PLAN_NAME };
    const created = await server.callTool("commitment_plans_create_or_update", {
      ...base,
      commitmentPlan: { location: "westus", sku: { name: "S1" } },
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("commitment_plans_patch", { ...base, parameters: { tags: { a: "b" } } });
    expect(patched.isError).toBeUndefined();
    const removed = await server.callTool("commitment_plans_remove", base);
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("association and usage history tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/move") ? json(ASSOCIATION) : json({ value: [] })));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      commitmentPlanName: PLAN_NAME,
      commitmentAssociationName: ASSOCIATION_NAME,
    };
    await server.callTool("commitment_associations_get", base);
    await server.callTool("commitment_associations_move", { ...base, moveRequest: { destinationPlanId: "/plans/b" } });
    await server.callTool("usage_history_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      commitmentPlanName: PLAN_NAME,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      ASSOCIATION_PATH,
      `${ASSOCIATION_PATH}/move`,
      `${PLAN_PATH}/usageHistory`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
