import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RubrikClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

function validInput(path: string): Record<string, unknown> {
  const pathParams: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      pathParams[name] = "abc";
    }
  }
  const input: Record<string, unknown> = { query: { limit: 1 } };
  if (Object.keys(pathParams).length > 0) {
    input.pathParams = pathParams;
  }
  return input;
}

const clusterInfo = {
  id: "cluster-1",
  name: "rubrik-1",
  version: "6.0.0",
  apiVersion: "1.0",
  acceptedEulaVersion: "1",
  latestEulaVersion: "1",
  timezone: { timezone: "UTC" },
};

describe("endpoint catalogue", () => {
  test("is non-empty, unique and lookup-able by operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
      expect(findEndpoint(entry.operationId)?.path).toBe(entry.path);
    }
    expect(findEndpoint("doesNotExist")).toBeUndefined();
  });
});

describe("RubrikClient", () => {
  test("getClusterInfo sends a bearer token to /cluster/{id}", async () => {
    const { fetch, calls } = mockFetch(() => json(clusterInfo));
    const client = new RubrikClient({ fetch, token: "token-123" });
    const info = await client.getClusterInfo("me");
    expect(info.name).toBe("rubrik-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://localhost/api/v1/cluster/me");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("supports basic authentication", async () => {
    const { fetch, calls } = mockFetch(() => json(clusterInfo));
    const client = new RubrikClient({ fetch, username: "admin", password: "pass" });
    await client.getClusterInfo("cluster-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic YWRtaW46cGFzcw==");
  });

  test("call() dispatches a POST operation with query and body", async () => {
    const target = findEndpoint("createSlaDomain");
    if (!target) {
      throw new Error("createSlaDomain missing from the catalogue");
    }
    const { fetch, calls } = mockFetch(() => json({ id: "sla-1" }));
    const client = createClient({ fetch });
    const result = await client.call(target.operationId, {
      query: { limit: 5, skip: undefined },
      body: { name: "Daily" },
    });
    expect(result).toEqual({ id: "sla-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/api/v1/sla_domain");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Daily" }));
    await expect(client.call("unknownOperation")).rejects.toThrow("Unknown operation");
  });

  test("buildUrl normalizes the base path and encodes parameters", () => {
    const client = new RubrikClient({ baseUrl: "https://cluster.test/api/v1/" });
    expect(client.buildUrl("/cluster/{id}", { id: "me" }).toString()).toBe(
      "https://cluster.test/api/v1/cluster/me"
    );
    expect(client.buildUrl("/event", {}, { limit: 10, after_id: "a b" }).toString()).toBe(
      "https://cluster.test/api/v1/event?limit=10&after_id=a+b"
    );
    expect(() => new RubrikClient({ baseUrl: "ftp://x.test" }).buildUrl("/event")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/cluster/{id}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/cluster/{id}", { id: "../../etc" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/cluster/{id}", { id: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/cluster/{id}", { id: "" })).toThrow("Empty path parameter");
    expect(client.buildUrl("/cluster/{id}", { id: "a b" }).pathname).toBe(
      "/api/v1/cluster/a%20b"
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(clusterInfo)
    );
    const client = new RubrikClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getClusterInfo("me")).resolves.toEqual(clusterInfo);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RubrikClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getClusterInfo("me").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new RubrikClient({ fetch, maxRetries: 3 });
    await expect(client.getClusterInfo("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RubrikClient({ fetch, maxRetries: 0 });
    await expect(client.getClusterInfo("me")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new RubrikClient({
      fetch: mockFetch(() => json(clusterInfo)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getClusterInfo("me")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RubrikClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getClusterInfo("me", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(validInput(tool.path)).success).toBe(true);
      expect(tool.inputSchema.safeParse({ query: { limit: { nested: true } } }).success).toBe(
        false
      );
    }
  });

  test("path parameters are required and validated", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getPublicClusterInfo");
    if (!tool) {
      throw new Error("getPublicClusterInfo missing from the catalogue");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pathParams: { id: "abc" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ pathParams: { id: true } }).success).toBe(false);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json(clusterInfo));
    const tools = createMcpTools(new RubrikClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getPublicClusterInfo");
    if (!tool) {
      throw new Error("getPublicClusterInfo tool missing");
    }
    const result = await tool.handler({ pathParams: { id: "me" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("rubrik-1");
    expect(calls[0]?.url).toBe("https://localhost/api/v1/cluster/me");
  });

  test("HTTP failures and invalid input become tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new RubrikClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("getPublicClusterInfo", { pathParams: {} });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("getPublicClusterInfo", { pathParams: { id: "me" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new RubrikClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-rubrikinc.github.io-v1-openapi");
  });
});
