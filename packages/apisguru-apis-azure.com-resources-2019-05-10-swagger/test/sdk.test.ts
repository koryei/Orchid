import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, expandPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  url: URL;
  headers: Headers;
  body: string;
}

interface Reply {
  status: number;
  body: string;
  headers?: Record<string, string>;
}

type MockServer = ReturnType<typeof Bun.serve>;

const ENDPOINT_COUNT = 64;

let server: MockServer | null = null;
let requests: Recorded[] = [];
let reply: (call: number) => Reply = () => ({ status: 200, body: "{}" });

function baseUrl(): string {
  if (!server) {
    throw new Error("mock server not started");
  }
  return `http://localhost:${server.port}`;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req: Request): Promise<Response> => {
      const body = await req.text();
      requests.push({ method: req.method, url: new URL(req.url), headers: new Headers(req.headers), body });
      const next = reply(requests.length);
      return new Response(next.body, {
        status: next.status,
        headers: { "Content-Type": "application/json", ...(next.headers ?? {}) },
      });
    },
  });
});

afterAll(() => {
  server?.stop(true);
});

function setup(handler: (call: number) => Reply): void {
  requests = [];
  reply = handler;
}

function client(extra: { maxRetries?: number; baseDelayMs?: number; bearerToken?: string } = {}): OrchidClient {
  return createClient({ baseUrl: baseUrl(), maxRetries: 0, baseDelayMs: 1, ...extra });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_COUNT);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(ENDPOINT_COUNT);
    expect(keys).toContain("GET /providers");
    expect(keys).toContain("PUT /{resourceId}");
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS exposes one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_COUNT);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const byId = MCP_TOOLS.find((tool) => tool.path === "/{resourceId}");
    expect(byId?.inputSchema.safeParse({}).success).toBe(false);
    expect(byId?.inputSchema.safeParse({ resourceId: "/subscriptions/s1" }).success).toBe(true);
  });

  test("expandPath fills placeholders and blocks traversal", () => {
    expect(expandPath("/subscriptions/{subscriptionId}/tagNames", { subscriptionId: "s1" })).toBe(
      "/subscriptions/s1/tagNames"
    );
    expect(() => expandPath("/subscriptions/{subscriptionId}/tagNames", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/{resourceId}", { resourceId: "../../etc/passwd" })).toThrow("Path traversal blocked");
    expect(() => expandPath("/{resourceId}", { resourceId: "a\r\nb" })).toThrow("Invalid path parameter");
  });
});

describe("OrchidClient", () => {
  test("GET sends api-version, bearer auth and path parameters to the mock server", async () => {
    setup(() => ({ status: 200, body: JSON.stringify({ value: [{ name: "rg1" }] }) }));
    const result = await client({ bearerToken: "token-value" }).call<{ value: { name: string }[] }>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups",
      { pathParams: { subscriptionId: "sub-1" }, query: { $top: 5 } }
    );
    expect(result.value[0]?.name).toBe("rg1");
    expect(requests).toHaveLength(1);
    const first = requests[0];
    expect(first?.method).toBe("GET");
    expect(first?.url.pathname).toBe("/subscriptions/sub-1/resourcegroups");
    expect(first?.url.searchParams.get("api-version")).toBe("2019-05-10");
    expect(first?.url.searchParams.get("$top")).toBe("5");
    expect(first?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(first?.headers.get("Accept")).toBe("application/json");
  });

  test("PUT serialises a JSON body and honours an explicit api-version", async () => {
    setup(() => ({ status: 200, body: JSON.stringify({ id: "rg", location: "eastus" }) }));
    await client().call("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg1" },
      query: { "api-version": "2020-01-01" },
      body: { location: "eastus" },
    });
    const first = requests[0];
    expect(first?.method).toBe("PUT");
    expect(first?.url.pathname).toBe("/subscriptions/sub-1/resourcegroups/rg1");
    expect(first?.url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(first?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(first?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    setup((call) =>
      call === 1
        ? { status: 429, body: JSON.stringify({ message: "slow down" }), headers: { "Retry-After": "0" } }
        : { status: 200, body: JSON.stringify(["tag"]) }
    );
    const result = await client({ maxRetries: 2 }).call<string[]>("GET", "/subscriptions/{subscriptionId}/tagNames", {
      pathParams: { subscriptionId: "sub-1" },
    });
    expect(result).toEqual(["tag"]);
    expect(requests).toHaveLength(2);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    setup(() => ({ status: 503, body: JSON.stringify({ message: "down" }) }));
    const error = await client({ maxRetries: 1 })
      .call("GET", "/providers")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(requests).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    setup(() => ({ status: 401, body: JSON.stringify({ message: "unauthorized" }) }));
    await expect(client({ maxRetries: 3 }).call("GET", "/providers")).rejects.toThrow("HTTP 401");
    expect(requests).toHaveLength(1);

    setup(() => ({ status: 200, body: "{not-json" }));
    await expect(client().call("GET", "/providers")).rejects.toThrow("Malformed JSON response");
  });
});

describe("MCP server", () => {
  test("a generated tool handler executes the underlying SDK call", async () => {
    setup(() => ({ status: 200, body: JSON.stringify({ value: [] }) }));
    const tools = createMcpTools(new OrchidClient({ baseUrl: baseUrl() }));
    const tool = tools.find((entry) => entry.operationId === "Tags_List");
    if (!tool) {
      throw new Error("Tags_List tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    expect(requests[0]?.url.pathname).toBe("/subscriptions/sub-1/tagNames");
  });

  test("tool handlers validate input and report HTTP failures", async () => {
    setup(() => ({ status: 401, body: JSON.stringify({ message: "unauthorized" }) }));
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: baseUrl(), maxRetries: 0 }));
    const invalid = await serverInstance.callTool("tags_list", {});
    expect(invalid.isError).toBe(true);
    const failure = await serverInstance.callTool("tags_list", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl: baseUrl() }));
    const result = await serverInstance.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(serverInstance.listTools()).toHaveLength(ENDPOINT_COUNT);
  });
});
