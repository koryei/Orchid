import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SoftwarePlanClient,
  createClient,
  type FetchLike,
  type HybridUseBenefitModel,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = `subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Compute/hostGroups/hg1/hosts/host1`;
const PLAN_ID = "94f46eda-45f8-493a-8425-251921463a89";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register",
      "GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits",
      "DELETE /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      "GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      "PATCH /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      "PUT /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      "GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions",
      "GET /{scope}/providers/Microsoft.SoftwarePlan/operations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SoftwarePlanClient", () => {
  test("register posts to the management host with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SoftwarePlanClient({ fetch, token: "secret-token" });
    await expect(client.register(SUBSCRIPTION)).resolves.toBeUndefined();
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.SoftwarePlan/register`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listHybridUseBenefits forwards $filter and keeps the multi-segment scope path", async () => {
    const payload = { value: [{ sku: { name: "SQL_Server_EE_AHB" } }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listHybridUseBenefits(SCOPE, { filter: "SQL_Server_EE_AHB" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits`);
    expect(url.searchParams.get("$filter")).toBe("SQL_Server_EE_AHB");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
  });

  test("get, revisions and operations hit their documented paths", async () => {
    const benefit: HybridUseBenefitModel = { sku: { name: "SQL_Server_Perpetual" }, etag: 1 };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json({ value: [{ name: "read" }] }) : json(benefit)
    );
    const client = new SoftwarePlanClient({ fetch });
    await expect(client.getHybridUseBenefit(SCOPE, PLAN_ID)).resolves.toEqual(benefit);
    await client.listHybridUseBenefitRevisions(SCOPE, PLAN_ID);
    await client.listOperations(SCOPE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/${PLAN_ID}`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/${PLAN_ID}/revisions`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/${SCOPE}/providers/Microsoft.SoftwarePlan/operations`);
  });

  test("create and update send JSON bodies with the right verbs", async () => {
    const body: HybridUseBenefitModel = { sku: { name: "SQL_Server_EE_AHB" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, etag: 2 }));
    const client = createClient({ fetch });
    await expect(client.createHybridUseBenefit(SCOPE, PLAN_ID, body)).resolves.toEqual({ ...body, etag: 2 });
    await client.updateHybridUseBenefit(SCOPE, PLAN_ID, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("deleteHybridUseBenefit resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteHybridUseBenefit(SCOPE, PLAN_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/${PLAN_ID}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SoftwarePlanClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations(SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "InvalidRequestParameter" }, 503));
    const failing = new SoftwarePlanClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "InvalidRequestParameter" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SoftwarePlanClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getHybridUseBenefit("subscriptions/../secrets", PLAN_ID)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SoftwarePlanClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new SoftwarePlanClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("hybrid_use_benefit_list handler executes the SDK call", async () => {
    const payload = { value: [{ sku: { name: "SQL_Server_EE_AHB" } }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new SoftwarePlanClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hybrid_use_benefit_list");
    if (!tool) {
      throw new Error("hybrid_use_benefit_list tool missing");
    }
    const result = await tool.handler({ scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("hybrid_use_benefit_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SoftwarePlanClient({ fetch }));
    const invalid = await server.callTool("hybrid_use_benefit_get", { scope: "", planId: PLAN_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("hybrid_use_benefit_get", { scope: SCOPE, planId: PLAN_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("hybrid_use_benefit_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ sku: { name: "SQL_Server_EE_AHB" } }));
    const server = createMcpServer(new SoftwarePlanClient({ fetch }));
    const result = await server.callTool("hybrid_use_benefit_create", {
      scope: SCOPE,
      planId: PLAN_ID,
      body: { sku: { name: "SQL_Server_EE_AHB" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ sku: { name: "SQL_Server_EE_AHB" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("software_plan_register and delete tools return null payloads", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new SoftwarePlanClient({ fetch }));
    const registered = await server.callTool("software_plan_register", { subscriptionId: SUBSCRIPTION });
    expect(registered.isError).toBeUndefined();
    expect(registered.content[0]?.text).toBe("null");
    const deleted = await server.callTool("hybrid_use_benefit_delete", { scope: SCOPE, planId: PLAN_ID });
    expect(deleted.content[0]?.text).toBe("null");
  });
});
