import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  CREATE_BODY,
  PLAN,
  PLAN_NAME,
  PLAN_PARAMS,
  PLAN_PATH,
  PLANS,
  RG,
  RG_PLANS_PATH,
  SUB_ID,
  SUB_PLANS_PATH,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(5);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(5);
    for (const operationId of [
      "DdosProtectionPlans_List",
      "DdosProtectionPlans_ListByResourceGroup",
      "DdosProtectionPlans_Delete",
      "DdosProtectionPlans_Get",
      "DdosProtectionPlans_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("ddosProtectionPlansList hits the subscription route with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PLANS));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.ddosProtectionPlansList(SUB_ID);
    expect(result.value).toHaveLength(2);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_PLANS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("ddosProtectionPlansListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(PLANS));
    const client = new OrchidClient({ fetch });
    const result = await client.ddosProtectionPlansListByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(result.value?.[0]?.name).toBe("plan1");
    expect(calls[0]?.url.pathname).toBe(RG_PLANS_PATH);
  });

  test("ddosProtectionPlansGet and ddosProtectionPlansDelete share the plan scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const plan = await client.ddosProtectionPlansGet(PLAN_PARAMS);
    expect(plan.name).toBe(PLAN_NAME);
    expect(plan.properties?.provisioningState).toBe("Succeeded");
    const deleted = await client.ddosProtectionPlansDelete(PLAN_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([PLAN_PATH, PLAN_PATH]);
  });

  test("ddosProtectionPlansCreateOrUpdate uses PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.ddosProtectionPlansCreateOrUpdate(PLAN_PARAMS, CREATE_BODY);
    expect(created.name).toBe(PLAN_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLAN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ddosProtectionPlansGet(PLAN_PARAMS)).resolves.toEqual(PLAN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ddosProtectionPlansList(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.ddosProtectionPlansGet(PLAN_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ddosProtectionPlansList(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/plans")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_PLANS_PATH, { subscriptionId: SUB_ID }).toString()).toContain(SUB_PLANS_PATH);

    const { fetch } = mockFetch(() => json(PLANS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.ddosProtectionPlansList(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.ddosProtectionPlansList(SUB_ID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ddos_protection_plans_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PLANS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "ddos_protection_plans_list");
    if (!listTool) {
      throw new Error("expected MCP tool is missing");
    }
    const listed = await listTool.handler({ subscriptionId: SUB_ID, apiVersion: API_VERSION });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(2);
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_PLANS_PATH]);
  });

  test("ddos_protection_plans_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_protection_plans_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ddos_protection_plans_get", PLAN_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("ddos_protection_plans_create_or_update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PLAN)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("ddos_protection_plans_create_or_update", {
      ...PLAN_PARAMS,
      body: { location: "westus", properties: { virtualNetworks: [] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PLAN_NAME);
    const deleted = await server.callTool("ddos_protection_plans_delete", PLAN_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("ddos_protection_plans_list_by_resource_group handler works end to end", async () => {
    const { fetch, calls } = mockFetch(() => json(PLANS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const grouped = await server.callTool("ddos_protection_plans_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(grouped.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(RG_PLANS_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
