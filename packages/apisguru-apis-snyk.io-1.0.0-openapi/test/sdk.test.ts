import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    expect(SDK_ENDPOINTS.length).toBe(103);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /group/{groupId}/audit");
    expect(keys).toContain("GET /org/{orgId}/project/{projectId}/dep-graph");
    expect(keys).toContain("POST /reporting/issues/");
    expect(keys).toContain("GET /user/me/notification-settings/org/{orgId}/project/{projectId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrgs hits /orgs and decodes JSON", async () => {
    const payload = { orgs: [{ id: "1", name: "defaultOrg" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://api.test/v1" });
    await expect(client.callOperation("listOrgs")).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.test/v1/orgs");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the Snyk token authorization header and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, token: "secret-token", apiVersion: "2022-02-16" });
    await client.callOperation("getMe");
    expect(calls[0]?.headers.get("Authorization")).toBe("token secret-token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("version")).toBe("2022-02-16");
  });

  test("substitutes path parameters and joins array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.callOperation("listProjects", {
      path: { orgId: "org-1" },
      query: { name: "my project", perPage: 100 },
      body: { filters: { origin: "github" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/org/org-1/projects");
    expect(url.searchParams.get("name")).toBe("my project");
    expect(url.searchParams.get("perPage")).toBe("100");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ filters: { origin: "github" } });
  });

  test("encodes multi-segment path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.callOperation("listSnapshotIssuePaths", {
      path: { orgId: "o", projectId: "p", snapshotId: "s", issueId: "npm:qs:20140806-1" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/org/o/project/p/history/s/issue/npm%3Aqs%3A20140806-1/paths"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "x" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.callOperation("listWebhooks", { path: { orgId: "o" } })).resolves.toEqual([{ id: "x" }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.callOperation("getMe").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.callOperation("getMe")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects missing path parameters, unsafe segments and bad protocols", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/org/{orgId}/projects")).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/org/{orgId}/projects", { orgId: "../etc" })).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://x.test" }).buildUrl("/orgs")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.callOperation("listOrgs", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(toolKeys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_me handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "u1", username: "example" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "getMe");
    if (!tool) {
      throw new Error("getMe tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"u1","username":"example"}');
  });

  test("path parameters reach the request and HTTP failures become tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("getWebhook", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("getWebhook", { path: { orgId: "o1", webhookId: "w1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/org/o1/webhooks/w1");
  });

  test("query parameters are forwarded to the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [], total: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("getIssues", {
      query: { from: "2017-07-01", to: "2017-07-07", perPage: 100, groupBy: "issue" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reporting/issues/");
    expect(url.searchParams.get("from")).toBe("2017-07-01");
    expect(url.searchParams.get("perPage")).toBe("100");
    expect(url.searchParams.get("groupBy")).toBe("issue");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
