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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const SCOPE = "subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/HostGroups/hg-1/hosts/host-1";
const PLAN_ID = "94f46eda-45f8-493a-8425-251921463a89";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.SoftwarePlan/operations");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("register posts to the subscription provider path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.register("sub-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.SoftwarePlan/register");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("listHybridUseBenefits forwards the filter and decodes the list", async () => {
    const payload = { value: [{ sku: { name: "SQL_Server_EE_AHB" } }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listHybridUseBenefits({ scope: SCOPE, filter: "SQL_Server_EE_AHB" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits`);
    expect(url.searchParams.get("$filter")).toBe("SQL_Server_EE_AHB");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getHybridUseBenefit encodes path parameters and sends the bearer token", async () => {
    const benefit = { sku: { name: "SQL_Server_Perpetual" }, name: "plan" };
    const { fetch, calls } = mockFetch(() => json(benefit));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getHybridUseBenefit({ scope: SCOPE, planId: PLAN_ID });
    expect(result).toEqual(benefit);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/${PLAN_ID}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createHybridUseBenefit PUTs a JSON body and updateHybridUseBenefit PATCHes it", async () => {
    const { fetch, calls } = mockFetch(() => json({ sku: { name: "SQL_Server_EE_AHB" } }));
    const client = new OrchidClient({ fetch });
    const body = { sku: { name: "SQL_Server_EE_AHB" } };
    await client.createHybridUseBenefit({ scope: SCOPE, planId: PLAN_ID }, body);
    await client.updateHybridUseBenefit({ scope: SCOPE, planId: PLAN_ID }, body);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("deleteHybridUseBenefit and listHybridUseBenefitRevisions hit the right paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });
    await client.deleteHybridUseBenefit({ scope: SCOPE, planId: PLAN_ID });
    const revisions = await client.listHybridUseBenefitRevisions({ scope: SCOPE, planId: PLAN_ID });
    expect(revisions).toEqual({ value: [] });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/${PLAN_ID}/revisions`
    );
  });

  test("listOperations decodes the operation list", async () => {
    const payload = { value: [{ name: "Microsoft.SoftwarePlan/hybridUseBenefits/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations({ scope: SCOPE });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.SoftwarePlan/operations`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations({ scope: SCOPE })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations({ scope: SCOPE })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ scope: SCOPE })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ scope: SCOPE }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/{scope}/providers/Microsoft.SoftwarePlan/operations", { scope: SCOPE })).toThrow(
      "Unsupported protocol"
    );
    const https = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => https.buildUrl("/{scope}/providers/Microsoft.SoftwarePlan/operations")).toThrow(
      "Missing path parameter: scope"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("hybrid_use_benefit_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ sku: { name: "SQL_Server_EE_AHB" } }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hybrid_use_benefit_list");
    if (!tool) {
      throw new Error("hybrid_use_benefit_list tool missing");
    }
    const result = await tool.handler({ scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ sku: { name: "SQL_Server_EE_AHB" } }],
    });
  });

  test("create handler forwards the body and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ sku: { name: "SQL_Server_EE_AHB" } }) : json({ message: "bad request" }, 400)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("hybrid_use_benefit_create", {
      scope: SCOPE,
      planId: PLAN_ID,
      body: { sku: { name: "SQL_Server_EE_AHB" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ sku: { name: "SQL_Server_EE_AHB" } });
    const failure = await server.callTool("hybrid_use_benefit_create", {
      scope: SCOPE,
      planId: PLAN_ID,
      body: { sku: { name: "SQL_Server_EE_AHB" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("invalid input is rejected by the schema without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("hybrid_use_benefit_get", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
