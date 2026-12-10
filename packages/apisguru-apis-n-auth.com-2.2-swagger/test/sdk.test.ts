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
    calls.push({
      url: url.toString(),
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

const SID = "c2VydmVy";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(55);
    expect(keys).toContain("GET /servers/{serverid}/sessions/");
    expect(keys).toContain("POST /servers/{serverid}/users/{userid}/provokelogin");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getServers sends X-apikey/X-su headers and query parameters", async () => {
    const payload = { servers: [], totalnumber: 0 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "k-1", roleId: "r-1" });
    const result = await client.getServers({ limit: 10, marker: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-apikey")).toBe("k-1");
    expect(calls[0]?.headers.get("X-su")).toBe("r-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nextauth.com");
    expect(url.pathname).toBe("/servers/");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("marker")).toBe("5");
  });

  test("getAccount interpolates and encodes path parameters", async () => {
    const account = { id: 7, description: "phone" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = createClient({ fetch });
    const result = await client.getAccount(SID, 7);
    expect(result).toEqual(account);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/servers/${SID}/accounts/7/`);
  });

  test("getSession forwards the X-nonce header", async () => {
    const { fetch, calls } = mockFetch(() => json({ loggedin: true, userid: "alice" }));
    const client = new OrchidClient({ fetch });
    const status = await client.getSession(SID, "nonce-1");
    expect(status).toEqual({ loggedin: true, userid: "alice" });
    expect(calls[0]?.headers.get("X-nonce")).toBe("nonce-1");
  });

  test("createTransaction posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ tid: "dGlk" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createTransaction(SID, "nonce-2", { amount: "10.00", benificiary: "bob" });
    expect(result).toEqual({ tid: "dGlk" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ amount: "10.00", benificiary: "bob" });
  });

  test("getGlobalAttributes decodes plain text responses", async () => {
    const { fetch } = mockFetch(() => new Response("color=blue\nsize=large", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getGlobalAttributes()).resolves.toBe("color=blue\nsize=large");
  });

  test("getServerVash returns binary data", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const { fetch } = mockFetch(() => new Response(bytes, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const buffer = await client.getServerVash(SID);
    expect(new Uint8Array(buffer)).toEqual(bytes);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ permissions: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAllPermissions(SID)).resolves.toEqual({ permissions: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getApiKeys().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getApiKeys()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getApiKeys()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getApiKeys({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/servers/")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-bad": "a\r\nb" } });
    await expect(injected.getApiKeys()).rejects.toThrow("CRLF");
  });

  test("drops prototype-pollution query keys", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/servers/", { __proto__: "x", limit: 1 });
    expect(url.search).toBe("?limit=1");
  });

  test("requires every path parameter to be provided", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/servers/{serverid}/")).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(55);
    expect(new Set(keys).size).toBe(55);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_servers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ servers: [], totalnumber: 0 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_servers");
    if (!tool) {
      throw new Error("get_servers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"servers\":[],\"totalnumber\":0}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_account", { serverid: SID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_account", { serverid: SID, accountid: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("binary tool encodes bytes as base64", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const { fetch } = mockFetch(() => new Response(bytes, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_server_vash", { serverid: SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ byteLength: 3, base64: "AQID" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(55);
  });
});
