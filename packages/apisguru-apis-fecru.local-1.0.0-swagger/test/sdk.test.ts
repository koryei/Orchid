import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FecruClient,
  SDK_ENDPOINTS,
  createClient,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, endpointSchema } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(calls.length);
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
  test("lists every operation with unique ids and methods", () => {
    expect(SDK_ENDPOINTS).toHaveLength(113);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(113);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/rest-service-fecru"))).toBe(true);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
  });

  test("extracts path parameter names from templates", () => {
    expect(pathParamNames("/rest-service-fecru/admin/groups/{name}/users")).toEqual(["name"]);
    expect(
      pathParamNames("/rest-service-fecru/admin/projects/{sourceProjectKey}/move-reviews/{destinationProjectKey}")
    ).toEqual(["sourceProjectKey", "destinationProjectKey"]);
    expect(pathParamNames("/rest-service-fecru/server-v1")).toEqual([]);
  });
});

describe("FecruClient", () => {
  test("builds a same-origin URL and encodes path parameters", () => {
    const client = new FecruClient();
    const url = client.buildUrl("/rest-service-fecru/admin/groups/{name}", { name: "dev ops/team" });
    expect(url.origin).toBe("http://fecru.local");
    expect(url.pathname).toBe("/context/rest-service-fecru/admin/groups/dev%20ops%2Fteam");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new FecruClient();
    expect(() => client.buildUrl("/rest-service-fecru/admin/groups/{name}")).toThrow("Missing path parameter: name");
    expect(() =>
      new FecruClient({ baseUrl: "ftp://fecru.local" }).buildUrl("/rest-service-fecru/server-v1")
    ).toThrow("Unsupported protocol");
  });

  test("call() maps an operation id to its method, path and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ groups: ["a"] }));
    const client = createClient({ fetch });
    const result = await client.call("get_/rest-service-fecru/admin/groups/", { query: { prefix: "dev" } });
    expect(result).toEqual({ groups: ["a"] });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/context/rest-service-fecru/admin/groups/");
    expect(calls[0]?.url.searchParams.get("prefix")).toBe("dev");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("sends JSON bodies for PUT and drops empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new FecruClient({ fetch });
    await client.request("PUT", "/rest-service-fecru/admin/users/{name}", {
      pathParams: { name: "alice" },
      query: { action: "", flag: false },
      body: { displayName: "Alice" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe("/context/rest-service-fecru/admin/users/alice");
    expect(calls[0]?.url.searchParams.get("action")).toBeNull();
    expect(calls[0]?.url.searchParams.get("flag")).toBe("false");
    expect(calls[0]?.body).toBe('{"displayName":"Alice"}');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("authenticates with basic credentials or a bearer token", async () => {
    const basic = mockFetch(() => json({}));
    await new FecruClient({ fetch: basic.fetch, username: "admin", password: "secret" }).call("getInfo");
    expect(basic.calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("admin:secret")}`);

    const bearer = mockFetch(() => json({}));
    await new FecruClient({ fetch: bearer.fetch, token: "abc123" }).call("getInfo");
    expect(bearer.calls[0]?.headers.get("Authorization")).toBe("Bearer abc123");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ version: "4.8" })
    );
    const client = new FecruClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getInfo")).resolves.toEqual({ version: "4.8" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new FecruClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getInfo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new FecruClient({ fetch, maxRetries: 3 });
    await expect(client.call("getInfo")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    await expect(new FecruClient({ fetch, maxRetries: 0 }).call("getInfo")).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies untouched", async () => {
    const { fetch } = mockFetch(
      () => new Response("plain body", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    await expect(new FecruClient({ fetch }).call("getInfo")).resolves.toBe("plain body");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FecruClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getInfo", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("throws for unknown operation ids", async () => {
    const client = new FecruClient();
    expect(() => client.endpoint("does_not_exist")).toThrow("Unknown operation: does_not_exist");
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("derives path parameters into the strict schema", () => {
    const endpoint = SDK_ENDPOINTS.find((e) => e.path === "/rest-service-fecru/admin/users/{name}/groups");
    if (!endpoint) {
      throw new Error("users groups endpoint missing");
    }
    const schema = endpointSchema(endpoint);
    expect(schema.safeParse({ name: "alice" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ name: "alice", extra: 1 }).success).toBe(false);
  });

  test("handler executes the SDK call with path and query params", async () => {
    const { fetch, calls } = mockFetch(() => json(["jdoe"]));
    const tools = createMcpTools(new FecruClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "listGroupUsers");
    if (!tool) {
      throw new Error("listGroupUsers tool missing");
    }
    const result = await tool.handler({ name: "devs" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"jdoe\"]");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/context/rest-service-fecru/admin/groups/devs/users");
  });

  test("reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new FecruClient({ fetch }));
    const loginTool = MCP_TOOLS.find((tool) => tool.operationId === "login");
    if (!loginTool) {
      throw new Error("login tool missing");
    }
    const invalid = await server.callTool(loginTool.name, { unexpected: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(loginTool.name, {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new FecruClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
