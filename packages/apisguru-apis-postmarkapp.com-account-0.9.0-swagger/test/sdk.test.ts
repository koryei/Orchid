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
  test("covers all 23 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /domains");
    expect(keys).toContain("POST /domains/{domainid}/rotatedkim");
    expect(keys).toContain("PUT /templates/push");
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("listDomains sends paging query params and the account token header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Domains: [{ ID: 1, Name: "example.com" }], TotalCount: 1 }));
    const client = new OrchidClient({ fetch, accountToken: "account-token" });
    const result = await client.listDomains({ count: 25, offset: 50 });
    expect(result.TotalCount).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/domains");
    expect(url.searchParams.get("count")).toBe("25");
    expect(url.searchParams.get("offset")).toBe("50");
    expect(calls[0]?.headers.get("X-Postmark-Account-Token")).toBe("account-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createDomain posts a JSON body and returns the created domain", async () => {
    const { fetch, calls } = mockFetch(() => json({ ID: 7, Name: "created.test" }));
    const client = createClient({ fetch });
    const domain = await client.createDomain({ Name: "created.test", ReturnPathDomain: "rp.created.test" });
    expect(domain.ID).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Name: "created.test",
      ReturnPathDomain: "rp.created.test",
    });
  });

  test("path parameters are URL-encoded into the request path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ID: 12 }));
    const client = new OrchidClient({ fetch });
    await client.getServerInformation(12);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/servers/12");
  });

  test("deleteServer handles an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteServer(3)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/servers/3");
  });

  test("pushTemplates sends the template push payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ Templates: [{ Alias: "welcome", Action: "created" }], TotalCount: 1 }));
    const client = new OrchidClient({ fetch });
    const response = await client.pushTemplates({ SourceServerId: 1, DestinationServerId: 2, PerformChanges: true });
    expect(response.TotalCount).toBe(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/templates/push");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      SourceServerId: 1,
      DestinationServerId: 2,
      PerformChanges: true,
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ErrorCode: 429, Message: "slow down" }, 429, { "Retry-After": "0" }) : json({ TotalCount: 0 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServers({ count: 5, offset: 0 })).resolves.toEqual({ TotalCount: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: 503, Message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSenderSignatures({ count: 1, offset: 0 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ ErrorCode: 503, Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: 422, Message: "invalid" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDomain(1)).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDomain(1)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a non-http base URL protocol", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/domains")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in the account token header", async () => {
    const { fetch } = mockFetch(() => json({ TotalCount: 0 }));
    const client = new OrchidClient({ fetch, accountToken: "bad\r\nInjected: 1" });
    await expect(client.listDomains({ count: 1, offset: 0 })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDomain(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_servers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Servers: [{ ID: 1, Name: "primary" }], TotalCount: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_servers");
    if (!tool) {
      throw new Error("list_servers tool missing");
    }
    const result = await tool.handler({ count: 10, offset: 0 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Servers":[{"ID":1,"Name":"primary"}],"TotalCount":1}');
  });

  test("get_domain handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ ErrorCode: 401, Message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_domain", { domainid: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_domain", { domainid: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
