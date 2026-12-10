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

const OPERATIONS = [
  "GET /apis",
  "GET /apis/{owner}",
  "DELETE /apis/{owner}/{api}",
  "GET /apis/{owner}/{api}",
  "POST /apis/{owner}/{api}",
  "DELETE /apis/{owner}/{api}/{version}",
  "POST /apis/{owner}/{api}/{version}",
  "GET /apis/{owner}/{api}/{version}/swagger.json",
  "GET /apis/{owner}/{api}/{version}/swagger.yaml",
  "POST /auth/login",
  "POST /auth/login/apinf",
  "POST /auth/login/apinf_token",
  "POST /auth/logout",
  "POST /auth/ping",
  "POST /auth/register",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(OPERATIONS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchApis forwards listing query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "demo" }]));
    const client = new OrchidClient({ fetch });
    const result = await client.searchApis({ query: "weather", limit: 5, offset: 2, sort: "NAME" });
    expect(result).toEqual([{ name: "demo" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/api/v1/apis");
    expect(url.searchParams.get("query")).toBe("weather");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("offset")).toBe("2");
    expect(url.searchParams.get("sort")).toBe("NAME");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOwnerApis encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.getOwnerApis("acme corp", { order: "DESC" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/apis/acme%20corp");
    expect(url.searchParams.get("order")).toBe("DESC");
  });

  test("saveDefinition sends the definition body and options", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "demo" }, 201));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const meta = await client.saveDefinition(
      "owner",
      "api",
      { swagger: "2.0", info: { title: "demo" } },
      { private: true, force: true }
    );
    expect(meta).toEqual({ name: "demo" });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("secret-token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ swagger: "2.0", info: { title: "demo" } });
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/api/v1/apis/owner/api");
    expect(url.searchParams.get("private")).toBe("true");
    expect(url.searchParams.get("force")).toBe("true");
  });

  test("deleteApiVersion and publishApiVersion hit the version path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "demo" }) : new Response("", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.deleteApiVersion("owner", "api", "1.0.0");
    await client.publishApiVersion("owner", "api", "1.0.0");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "DELETE /api/v1/apis/owner/api/1.0.0",
      "POST /api/v1/apis/owner/api/1.0.0",
    ]);
  });

  test("getYamlDefinition returns raw text", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("swagger: '2.0'\n", {
          status: 200,
          headers: { "Content-Type": "text/vnd.yaml" },
        })
    );
    const client = new OrchidClient({ fetch });
    const yaml = await client.getYamlDefinition("owner", "api", "1.0.0");
    expect(yaml).toBe("swagger: '2.0'\n");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/apis/owner/api/1.0.0/swagger.yaml");
  });

  test("login posts credentials and decodes the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "abc", username: "jane" }));
    const client = new OrchidClient({ fetch });
    const token = await client.login({ username: "jane", password: "hunter2" });
    expect(token).toEqual({ token: "abc", username: "jane" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/auth/login");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "jane", password: "hunter2" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json([{ name: "demo" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchApis()).resolves.toEqual([{ name: "demo" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.logout().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad password" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.login({ username: "a", password: "b" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getApiVersions("owner", "api")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.logout({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apis")).toThrow("Unsupported protocol");
    const injectable = new OrchidClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(injectable.logout()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_apis handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "demo" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_apis");
    if (!tool) {
      throw new Error("search_apis tool missing");
    }
    const result = await tool.handler({ limit: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"demo\"}]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("3");
  });

  test("login handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad password" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("login", { username: "jane" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("login", { username: "jane", password: "nope" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
