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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";
const RG_LIST_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${"/providers/Microsoft.Network/ddosProtectionPlans"}`;
const PLAN_PATH = `${RG_LIST_PATH}/{ddosProtectionPlanName}`;

const RESOLVED_RG_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans";

const PLAN: DdosProtectionPlan = {
  id: `${RESOLVED_RG_PATH}/test-plan`,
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

const PLAN_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  ddosProtectionPlanName: "test-plan",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${LIST_PATH}`,
      `GET ${RG_LIST_PATH}`,
      `DELETE ${PLAN_PATH}`,
      `GET ${PLAN_PATH}`,
      `PUT ${PLAN_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "DdosProtectionPlans_List",
      "DdosProtectionPlans_ListByResourceGroup",
      "DdosProtectionPlans_Delete",
      "DdosProtectionPlans_Get",
      "DdosProtectionPlans_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("ddosProtectionPlansList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansList({ subscriptionId: "subid" });
    expect(result).toEqual(PLAN_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("ddosProtectionPlansListByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = createClient({ fetch });
    const result = await client.ddosProtectionPlansListByResourceGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      apiVersion: "2018-10-01",
    });
    expect(result).toEqual(PLAN_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOLVED_RG_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("ddosProtectionPlansGet encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg1",
      ddosProtectionPlanName: "plan/1",
    });
    expect(result).toEqual(PLAN);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg1/providers/Microsoft.Network/ddosProtectionPlans/plan%2F1"
    );
  });

  test("ddosProtectionPlansCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansCreateOrUpdate({
      ...PLAN_PARAMS,
      parameters: { location: "westus" },
    });
    expect(result).toEqual(PLAN);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ location: "westus" });
  });

  test("ddosProtectionPlansDelete issues a DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.ddosProtectionPlansDelete(PLAN_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_RG_PATH}/test-plan`);
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.ddosProtectionPlansList({ subscriptionId: "subid" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ddosProtectionPlansList({ subscriptionId: "subid" })).resolves.toEqual(
      PLAN_LIST
    );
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

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "plan not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .ddosProtectionPlansGet(PLAN_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "plan not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.ddosProtectionPlansList({ subscriptionId: "subid" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().ddosProtectionPlansList({ subscriptionId: "" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient().ddosProtectionPlansGet({ ...PLAN_PARAMS, ddosProtectionPlanName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(PLAN_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    const error = await client
      .ddosProtectionPlansList({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("Invalid CRLF sequence in header value");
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
    expect(keys).toEqual([
      `GET ${LIST_PATH}`,
      `GET ${RG_LIST_PATH}`,
      `GET ${PLAN_PATH}`,
      `PUT ${PLAN_PATH}`,
      `DELETE ${PLAN_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ddos_protection_plans_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_protection_plans_list");
    if (!tool) {
      throw new Error("ddos_protection_plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans"
    );
  });

  test("ddos_protection_plans_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ddos_protection_plans_get", PLAN_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_RG_PATH}/test-plan`);
  });

  test("ddos_protection_plans_create_or_update handler sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ddos_protection_plans_create_or_update", {
      ...PLAN_PARAMS,
      parameters: { location: "westus", properties: { virtualNetworks: [{ id: "vnet-1" }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      location: "westus",
      properties: { virtualNetworks: [{ id: "vnet-1" }] },
    });
  });

  test("ddos_protection_plans_delete handler reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ddos_protection_plans_delete", PLAN_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_protection_plans_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("ddos_protection_plans_list", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(PLAN_LIST)).fetch })
    );
    expect(server.listTools()).toHaveLength(5);
    expect(server.listTools().map((tool) => tool.name)).toEqual([
      "ddos_protection_plans_list",
      "ddos_protection_plans_list_by_resource_group",
      "ddos_protection_plans_get",
      "ddos_protection_plans_create_or_update",
      "ddos_protection_plans_delete",
    ]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
