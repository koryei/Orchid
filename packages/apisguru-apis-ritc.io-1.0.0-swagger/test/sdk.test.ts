import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RitcClient,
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

const EXPECTED_KEYS = [
  "GET /actions",
  "POST /actions",
  "DELETE /actions/{action_id}",
  "GET /actions/{action_id}",
  "PATCH /actions/{action_id}",
  "GET /admin",
  "POST /admin/log",
  "GET /admin/ping",
  "GET /apps",
  "POST /apps",
  "GET /apps/channels/users",
  "GET /apps/channels/{channel_id}/users",
  "GET /apps/channels/{channel_id}/users/{user_id}",
  "POST /apps/channels/{channel_id}/users/{user_id}",
  "GET /apps/ext/api/credentials",
  "POST /apps/ext/api/credentials",
  "DELETE /apps/ext/api/credentials/{channel_id}",
  "GET /apps/ext/api/credentials/{channel_id}",
  "PATCH /apps/ext/api/credentials/{channel_id}",
  "POST /apps/rulegroup/run/{rule_id_list}",
  "POST /apps/rules/run",
  "DELETE /apps/{app_id}",
  "GET /apps/{app_id}",
  "PATCH /apps/{app_id}",
  "GET /channels",
  "POST /channels",
  "GET /channels/anonymous",
  "DELETE /channels/{channel_id}",
  "GET /channels/{channel_id}",
  "PATCH /channels/{channel_id}",
  "GET /channels/{channel_id}/functions",
  "POST /channels/{channel_id}/functions",
  "GET /channels/{channel_id}/functions/{function_id}",
  "POST /orgs",
  "GET /orgs/me",
  "GET /rules",
  "POST /rules",
  "DELETE /rules/{rule_id}",
  "GET /rules/{rule_id}",
  "PATCH /rules/{rule_id}",
  "POST /rules/{rule_id}/run",
  "GET /triggers",
  "POST /triggers",
  "DELETE /triggers/{trigger_id}",
  "GET /triggers/{trigger_id}",
  "PATCH /triggers/{trigger_id}",
  "GET /users",
  "POST /users",
  "GET /users/admin",
  "POST /users/admin",
  "DELETE /users/admin/{user_id}",
  "GET /users/admin/{user_id}",
  "PATCH /users/admin/{user_id}",
  "POST /users/authenticate/{user_id}/channel/{channel_id}",
  "DELETE /users/{user_id}",
  "GET /users/{user_id}",
  "PATCH /users/{user_id}",
  "GET /users/{user_id}/channels",
  "POST /users/{user_id}/channels",
  "DELETE /users/{user_id}/channels/{channel_id}",
  "GET /users/{user_id}/channels/{channel_id}",
  "GET /users/{user_id}/rules",
  "DELETE /users/{user_id}/rules/{rule_id}",
  "GET /users/{user_id}/rules/{rule_id}",
  "POST /users/{user_id}/rules/{rule_id}",
  "POST /users/{user_id}/rules/{rule_id}/run",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_KEYS);
    expect(new Set(EXPECTED_KEYS).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RitcClient", () => {
  test("listChannels hits /channels with the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "c1", name: "Support" }]));
    const client = new RitcClient({ fetch, apiKey: "secret-key" });
    const channels = await client.listChannels();
    expect(channels).toEqual([{ id: "c1", name: "Support" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ritc.io/channels");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new RitcClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.runRuleGroup("1,2,3", { breakWhenRuleFires: true, body: { amount: 10 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/apps/rulegroup/run/1%2C2%2C3");
    expect(url.searchParams.get("break_when_rule_fires")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ amount: 10 }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("defaults to the documented server and rejects missing path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RitcClient({ fetch });
    expect(client.baseUrl).toBe("https://api.ritc.io");
    await expect(client.request("GET", "/users/{user_id}")).rejects.toThrow("Missing path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "a1" }])
    );
    const client = new RitcClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listActions()).resolves.toEqual([{ id: "a1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RitcClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApps().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new RitcClient({ fetch, maxRetries: 3 });
    await expect(client.listRules()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RitcClient({ fetch, maxRetries: 0 });
    await expect(client.admin()).rejects.toThrow("Malformed JSON response");
  });

  test("delete operations resolve to undefined on an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.removeChannel("ch-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.ritc.io/channels/ch-1");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RitcClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.pingRitc({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps requests on the base origin", () => {
    const client = new RitcClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/channels")).toThrow("Unsupported protocol");
    const sameOrigin = new RitcClient({ baseUrl: "https://example.test/api" });
    expect(sameOrigin.buildUrl("//evil.test/channels").origin).toBe("https://example.test");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toContain("runRuleForAppUser");
  });

  test("list_channels handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: "c1" }]));
    const tools = createMcpTools(new RitcClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_channels");
    if (!tool) {
      throw new Error("list_channels tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"c1\"}]");
  });

  test("get_app_user handler passes path parameters through", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "u1" }]));
    const server = createMcpServer(new RitcClient({ fetch }));
    const result = await server.callTool("get_app_user", { user_id: "u1" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.ritc.io/users/u1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new RitcClient({ fetch }));
    const invalid = await server.callTool("add_action", { name: "n", channelId: "not-a-number", functionId: "f" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_app_user", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("get_app_user", { user_id: "u1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new RitcClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_KEYS.length);
  });
});
