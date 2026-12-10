import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACTION_PLAN,
  ACTION_PLAN_LIST,
  ACTION_PLAN_PATH,
  ACTION_PLAN_TEMPLATE,
  ACTION_PLANS_PATH,
  ACTION_PLANS_TEMPLATE,
  NOT_FOUND,
  PLAN_ID,
  SUB_ID,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([`GET ${ACTION_PLANS_TEMPLATE}`, `GET ${ACTION_PLAN_TEMPLATE}`]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(2);
  });
});

describe("OrchidClient", () => {
  test("listActionPlans hits the subscription actionPlans path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_PLAN_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listActionPlans();
    expect(result).toEqual(ACTION_PLAN_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(ACTION_PLANS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getActionPlan interpolates the planId into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_PLAN));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getActionPlan({ planId: PLAN_ID });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(ACTION_PLAN_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
  });

  test("honours a per-call apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_PLAN_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    await client.listActionPlans({ apiVersion: "2020-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ACTION_PLAN)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getActionPlan({ planId: PLAN_ID })).resolves.toEqual(ACTION_PLAN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listActionPlans().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(NOT_FOUND, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getActionPlan({ planId: PLAN_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listActionPlans()).rejects.toThrow("Malformed JSON response");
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
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/actionPlans")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listActionPlans({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_PLAN));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getActionPlan({ planId: PLAN_ID });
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

  test("action_plans_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_PLAN_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "action_plans_list");
    if (!tool) {
      throw new Error("action_plans_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACTION_PLAN_LIST));
    expect(calls[0]?.url.pathname).toBe(ACTION_PLANS_PATH);
  });

  test("action_plans_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(NOT_FOUND, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("action_plans_get", { subscriptionId: SUB_ID, planId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("action_plans_get", { subscriptionId: SUB_ID, planId: PLAN_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("action_plans_get returns the action plan payload on success", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_PLAN));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("action_plans_get", { subscriptionId: SUB_ID, planId: PLAN_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(`global/${PLAN_ID}`);
    expect(calls[0]?.url.pathname).toBe(ACTION_PLAN_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-azsadmin-actionplan-2019-01-01-swagger");
  });
});
