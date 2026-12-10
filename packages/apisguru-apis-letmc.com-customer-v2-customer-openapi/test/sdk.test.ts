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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(24);
    expect(keys).toContain("GET /v2/customer/{shortName}/branch/branches");
    expect(keys).toContain("GET /v2/customer/{shortName}/branch/branches/{branchID}");
    expect(keys).toContain("DELETE /v2/customer/{shortName}/session");
    expect(keys).toContain("POST /v2/customer/{shortName}/session");
    expect(keys).toContain("PUT /v2/customer/{shortName}/session/password");
    expect(keys).toContain("POST /v2/customer/{shortName}/landlord/tenancy/maintenance/preference");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBranches fills path params and forwards paging query params", async () => {
    const body = { Count: 1, Data: [{ OID: "b1", Name: "Main" }] };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getBranches("acme", { offset: 0, count: 25 });
    expect(result).toEqual(body);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://live-api.letmc.com");
    expect(url.pathname).toBe("/v2/customer/acme/branch/branches");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("count")).toBe("25");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("ApiKey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBranch encodes the branch ID into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ OID: "b/1" }));
    const client = createClient({ fetch });
    await client.getBranch("acme", "b/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/customer/acme/branch/branches/b%2F1");
  });

  test("login posts credentials as query params and returns the token text", async () => {
    const { fetch, calls } = mockFetch(() => json("token-123"));
    const client = new OrchidClient({ fetch });
    const token = await client.login("acme", { username: "user@example.com", password: "pw" });
    expect(token).toBe("token-123");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v2/customer/acme/session");
    expect(url.searchParams.get("username")).toBe("user@example.com");
    expect(url.searchParams.get("password")).toBe("pw");
  });

  test("logout resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.logout("acme", "token-123")).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("token")).toBe("token-123");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getPhotoDownload omits optional width and height when absent", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.getPhotoDownload("acme", { token: "t", photoID: "p1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("photoID")).toBe("p1");
    expect(url.searchParams.has("width")).toBe(false);
    expect(url.searchParams.has("height")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ AccountBalance: 10 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLandlordAccounting("acme", "t")).resolves.toEqual({ AccountBalance: 10 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLandlordSummary("acme", "t").catch((err: unknown) => err);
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
    await expect(client.getLandlordSettings("acme", "t")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLandlordRentArrears("acme", "t")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSessionInfo("acme", "t", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/customer/acme/session")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.getSessionInfo("acme", "t")).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_branches handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_branches");
    if (!tool) {
      throw new Error("get_branches tool missing");
    }
    const result = await tool.handler({ shortName: "acme", offset: 0, count: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Count\":0,\"Data\":[]}");
    expect(calls).toHaveLength(1);
  });

  test("login handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad login" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("login", { shortName: "acme" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("login", { shortName: "acme", username: "u", password: "p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("change_password sends a PUT with all query params", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("change_password", {
      shortName: "acme",
      token: "t",
      oldPassword: "old",
      newPassword: "new",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/v2/customer/acme/session/password");
    expect(url.searchParams.get("oldPassword")).toBe("old");
    expect(url.searchParams.get("newPassword")).toBe("new");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
