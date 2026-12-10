import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { ROUTES, pathParamNames, toOperationId } from "../src/routes";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(ROUTES.length);
    expect(new Set(keys).size).toBe(ROUTES.length);
    expect(keys).toContain("POST /alerts");
    expect(keys).toContain("GET /alerts/{alertId}/attachments/{attachmentId}");
    expect(keys).toContain("POST /teams/{teamId}/schedules");
    expect(keys).toContain("POST /webhooks/{webhookId}/enable");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("derives stable operation ids from method and path", () => {
    expect(toOperationId("POST", "/alerts")).toBe("postAlerts");
    expect(toOperationId("POST", "/alerts/{alertId}/acknowledge")).toBe("postAlertsAlertIdAcknowledge");
    expect(pathParamNames("/teams/{teamId}/memberships/{userId}")).toEqual(["teamId", "userId"]);
  });
});

describe("OrchidClient", () => {
  test("sends the API key header and decodes a JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "team-1", name: "Ops" }]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const teams = await client.call("getTeams");
    expect(teams).toEqual([{ id: "team-1", name: "Ops" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://connect.signl4.com/api/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-S4-Api-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("substitutes path placeholders and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "alert-9", title: "Disk full" }));
    const client = createClient({ fetch });
    const alert = await client.call("getAlertsAlertId", {
      path: { alertId: "alert-9" },
      query: { maxResults: 25 },
    });
    expect(alert).toEqual({ id: "alert-9", title: "Disk full" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/alerts/alert-9");
    expect(url.searchParams.get("maxResults")).toBe("25");
  });

  test("serialises a JSON body for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new-alert" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.call("postAlerts", { body: { title: "Fire", severity: 1 } });
    expect(created).toEqual({ id: "new-alert" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ title: "Fire", severity: 1 }));
  });

  test("percent-encodes path values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("getUsersUserId", { path: { userId: "ops@example.com" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/users/ops%40example.com");
  });

  test("throws when a required path parameter is missing", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("getAlertsAlertId", {})).rejects.toThrow('Missing path parameter "alertId"');
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getTeams")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getTeams").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getWebhooks")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns plain text bodies unchanged", async () => {
    const { fetch } = mockFetch(() => new Response("ok", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("postTeamsTeamIdMembershipsResendInviteMail", {
      path: { teamId: "t1" },
      body: { userMail: "a@b.c" },
    });
    expect(result).toBe("ok");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getUsers", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/teams")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://connect.signl4.com/api" });
    expect(() => client.buildUrl("//evil.test/teams")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("/teams/../users")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects unknown operation ids", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const call = client.call as (id: string) => Promise<unknown>;
    await expect(call("nopeNope")).rejects.toThrow("Unknown operation id: nopeNope");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(ROUTES.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(ROUTES.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("requires path parameters for templated operations", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getAlertsAlertId");
    if (!tool) {
      throw new Error("getAlertsAlertId tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { alertId: "a1" } }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "wh-1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getWebhooks");
    if (!tool) {
      throw new Error("getWebhooks tool missing");
    }
    const result = await tool.handler({ query: { teamId: "team-7" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":"wh-1"}]');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("teamId")).toBe("team-7");
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("delete_webhooks_webhook_id", { path: { webhookId: {} } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("delete_webhooks_webhook_id", { path: { webhookId: "w1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ROUTES.length);
  });
});
