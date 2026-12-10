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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /user/active/sessions",
      "POST /user/active/terminate",
      "GET /user/collections",
      "GET /user/invites",
      "GET /user/locations",
      "GET /user/masters",
      "PATCH /user/password",
      "POST /user/password",
      "PUT /user/password",
      "GET /user/projects",
      "GET /user/register",
      "POST /user/register",
      "GET /user/tests",
      "GET /user/top",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("retrieveProjects hits /user/projects with the api key and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4", error: "", result: [] }));
    const client = new OrchidClient({ fetch, apiKey: "abc" });
    const response = await client.retrieveProjects();
    expect(response.api_version).toBe("4");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://a.blazemeter.com");
    expect(url.pathname).toBe("/api/v4/user/projects");
    expect(url.searchParams.get("api_key")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("retrieveMasters forwards pagination query params and top returns an array", async () => {
    const { fetch, calls } = mockFetch(() => json(["one", "two"]));
    const client = createClient({ fetch });
    const result = await client.top();
    expect(result).toEqual(["one", "two"]);

    await client.retrieveMasters({ skip: 10, limit: 5 });
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe("/api/v4/user/masters");
    expect(url.searchParams.get("skip")).toBe("10");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("retrieveCollections omits empty pagination values", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4", error: "", result: [] }));
    const client = new OrchidClient({ fetch });
    await client.retrieveCollections({ skip: undefined, limit: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("panic_terminate posts a JSON body with the session ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4", error: "", result: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.panic_terminate({ session_ids: ["s1", "s2"] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ session_ids: ["s1", "s2"] });
  });

  test("password endpoints use PATCH, POST and PUT on the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4", error: "", result: "ok" }));
    const client = new OrchidClient({ fetch });
    const body = { currentPassword: "old", newPassword: "new" };
    await client.patchPassword(body);
    await client.postPassword(body);
    await client.putPassword(body);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST", "PUT"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe("/api/v4/user/password");
      expect(JSON.parse(call.body ?? "{}")).toEqual(body);
    }
  });

  test("register_retrieve uses query params while register sends a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4", error: "", result: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.register_retrieve({ email: "a@b.test", password: "pw", firstName: "A" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.searchParams.get("email")).toBe("a@b.test");
    expect(url.searchParams.get("firstName")).toBe("A");
    expect(url.searchParams.has("lastName")).toBe(false);

    await client.register({ firstName: "A", lastName: "B", email: "a@b.test", password: "pw" });
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      firstName: "A",
      lastName: "B",
      email: "a@b.test",
      password: "pw",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["a@b.test"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.retrieveInvites()).resolves.toEqual(["a@b.test"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.retrieveLocations().catch((err: unknown) => err);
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
    await expect(client.active_sessions()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.retrieveTests()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.retrieveProjects({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/user/top")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.top()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("PATCH /user/password");
    expect(keys).toContain("POST /user/active/terminate");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("top handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["alpha"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "top");
    if (!tool) {
      throw new Error("top tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"alpha\"]");
  });

  test("register handler validates input and forwards the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_version: "4", error: "", result: "ok" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const payload = { firstName: "A", lastName: "B", email: "a@b.test", password: "pw" };
    const result = await server.callTool("register", payload);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);

    const invalid = await server.callTool("register", { email: "a@b.test" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "retrieve_projects");
    if (!tool) {
      throw new Error("retrieve_projects tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
    expect(server.name).toBe("apisguru-apis-blazemeter.com-4-swagger");
  });
});
