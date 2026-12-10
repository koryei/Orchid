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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api-docs",
      "POST /expense/{action}/{reportId}",
      "GET /health",
      "PATCH /reimbursement/{projectId}",
      "POST /reimbursement/{projectId}",
      "POST /reset",
      "POST /tag",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("healthCheck hits /health and decodes the health payload", async () => {
    const health = {
      Status: "healthy",
      Githash: "62009963c9e1cedaf7a24649208983163f8c439e",
      Healths: [{ Name: "db", Healthy: true }],
    };
    const { fetch, calls } = mockFetch(() => json(health));
    const client = new OrchidClient({ fetch });
    const result = await client.healthCheck();
    expect(result).toEqual(health);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/reimbursement-service/v1/health");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the API key in the X-API-Key header and omits it when unset", async () => {
    const withKey = mockFetch(() => json({}));
    await new OrchidClient({ fetch: withKey.fetch, apiKey: "secret-key" }).getDoc();
    expect(withKey.calls[0]?.headers.get("X-API-Key")).toBe("secret-key");
    expect(new URL(withKey.calls[0]?.url ?? "").pathname).toBe("/reimbursement-service/v1/api-docs");

    const withoutKey = mockFetch(() => json({}));
    await createClient({ fetch: withoutKey.fetch }).getDoc();
    expect(withoutKey.calls[0]?.headers.has("X-API-Key")).toBe(false);
  });

  test("expenseAction encodes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.expenseAction("approve", "R-42");
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/reimbursement-service/v1/expense/approve/R-42");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.expenseAction("approve", "../admin")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("updateReimbursement sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ updated: true }));
    const client = new OrchidClient({ fetch });
    const policy = {
      Categories: ["Travel"],
      Owner: { Name: "Bugs Bunny", EmailAddress: "bugs@example.org" },
      ProjectURL: "https://funding.dev.platform.linuxfoundation.org/projects/asp-net",
    };
    await client.updateReimbursement("proj-1", policy);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/reimbursement-service/v1/reimbursement/proj-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(policy);
  });

  test("createReimbursement posts the merged create and update payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ created: true }));
    const client = new OrchidClient({ fetch });
    await client.createReimbursement("proj-2", {
      ProjectName: "The Looney Tunes Show",
      Categories: ["Anvils"],
      Owner: { Name: "Daffy Duck" },
      ProjectURL: "https://funding.dev.platform.linuxfoundation.org/projects/looney",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/reimbursement-service/v1/reimbursement/proj-2");
    expect(JSON.parse(calls[0]?.body ?? "{}").ProjectName).toBe("The Looney Tunes Show");
  });

  test("resetPolicy and tagPolicy post their bodies to the root endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.resetPolicy({ PolicyID: "F11B6C1D67DC6A3D", TemplatePolicyID: "AAAA" });
    await client.tagPolicy({ Username: "john_doe", TxnType: "Travel Fund", TicketID: "T-1" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/reimbursement-service/v1/reset",
      "/reimbursement-service/v1/tag",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}").Username).toBe("john_doe");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Message: "busy" }, 429, { "Retry-After": "0" }) : json({ Status: "healthy" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.healthCheck()).resolves.toEqual({ Status: "healthy" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: 500, Message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagPolicy({ Username: "u" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: 500, Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: 400, Message: "invalid" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.resetPolicy({ PolicyID: "x" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.healthCheck()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getDoc()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/health")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(safe.buildUrl("/health", { verbose: true }).toString()).toBe(
      "https://example.test/api/health?verbose=true"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api-docs",
      "POST /expense/{action}/{reportId}",
      "GET /health",
      "PATCH /reimbursement/{projectId}",
      "POST /reimbursement/{projectId}",
      "POST /reset",
      "POST /tag",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("health_check handler executes the SDK call", async () => {
    const health = { Status: "healthy" };
    const { fetch, calls } = mockFetch(() => json(health));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "health_check");
    if (!tool) {
      throw new Error("health_check tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(health));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/reimbursement-service/v1/health");
  });

  test("expense_action validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Code: 401, Message: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("expense_action", { action: "maybe", reportId: "R-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("expense_action", { action: "approve", reportId: "R-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_reimbursement requires a valid project URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_reimbursement", {
      projectId: "p1",
      policy: { Categories: ["Travel"], Owner: { Name: "Bugs" }, ProjectURL: "not-a-url" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("update_reimbursement", {
      projectId: "p1",
      policy: {
        Categories: ["Travel"],
        Owner: { Name: "Bugs" },
        ProjectURL: "https://funding.dev.platform.linuxfoundation.org/projects/asp-net",
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("create_reimbursement, reset_policy and tag_policy reach their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("create_reimbursement", {
      projectId: "p2",
      policy: {
        ProjectName: "Show",
        Categories: ["Carrots"],
        Owner: { Name: "Porky" },
        ProjectURL: "https://funding.dev.platform.linuxfoundation.org/projects/show",
      },
    });
    await server.callTool("reset_policy", { PolicyID: "F11B6C1D67DC6A3D" });
    await server.callTool("tag_policy", { Email: "john-doe@email.com", TxnType: "Travel Fund" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /reimbursement-service/v1/reimbursement/p2",
      "POST /reimbursement-service/v1/reset",
      "POST /reimbursement-service/v1/tag",
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
