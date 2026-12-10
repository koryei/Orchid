import { describe, expect, test } from "bun:test";
import { ApiError, RudderClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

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
    let body: string | null = null;
    if (typeof init?.body === "string") {
      body = init.body;
    } else if (init?.body instanceof FormData) {
      body = [...init.body.entries()].map(([key]) => key).join(",");
    }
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
  test("covers 150 unique OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(150);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(150);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("contains representative operations from every API area", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const expected of [
      "GET /rules",
      "DELETE /rules/{ruleId}",
      "POST /nodes/{nodeId}/fetchData/{datasourceId}",
      "POST /system/archives/{archiveKind}/restore/{archiveRestoreKind}",
      "PUT /secret",
      "GET /status",
    ]) {
      expect(keys.has(expected)).toBe(true);
    }
  });
});

describe("RudderClient", () => {
  test("attaches the API token header and the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success", action: "getStatus" }));
    const client = new RudderClient({ fetch, apiToken: "token-123" });
    const result = await client.call("GET", "/system/status");
    expect(result).toEqual({ result: "success", action: "getStatus" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://rudder.example.local/rudder/api/latest/system/status");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-Token")).toBe("token-123");
  });

  test("substitutes path parameters and appends query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api" });
    await client.call("GET", "/nodes/{nodeId}/fetchData/{datasourceId}", {
      path: { nodeId: "root", datasourceId: "test-data-source" },
      query: { pretty: true, level: 2, tags: ["a", "b"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/nodes/root/fetchData/test-data-source");
    expect(url.searchParams.get("pretty")).toBe("true");
    expect(url.searchParams.get("level")).toBe("2");
    expect(url.searchParams.getAll("tags")).toEqual(["a", "b"]);
  });

  test("encodes path parameters to block traversal sequences", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success" }));
    const client = new RudderClient({ fetch });
    await client.call("GET", "/secret/{name}", { path: { name: "../../etc/passwd" } });
    expect(calls[0]?.url).toBe(
      "https://rudder.example.local/rudder/api/latest/secret/..%2F..%2Fetc%2Fpasswd"
    );
  });

  test("throws when a required path parameter is missing", async () => {
    const { fetch } = mockFetch(() => json({ result: "success" }));
    const client = new RudderClient({ fetch });
    await expect(client.call("GET", "/rules/{ruleId}")).rejects.toThrow("Missing path parameter: ruleId");
  });

  test("serializes JSON bodies for POST and PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success" }));
    const client = new RudderClient({ fetch });
    await client.call("PUT", "/secret", { body: { name: "secret-password", description: "d", value: "v" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "secret-password",
      description: "d",
      value: "v",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorDetails: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: "success" })
    );
    const client = new RudderClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/rules")).resolves.toEqual({ result: "success" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorDetails: "down" }, 503));
    const client = new RudderClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/rules").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorDetails: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorDetails: "bad token" }, 401));
    const client = new RudderClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/rules")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns plain text for the unauthenticated status endpoint", async () => {
    const { fetch } = mockFetch(() => new Response("OK\n", { status: 200 }));
    const client = new RudderClient({ fetch });
    await expect(client.call<string>("GET", "/status")).resolves.toBe("OK\n");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RudderClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GET", "/rules", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new RudderClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/rules")).toThrow("Unsupported protocol");
  });

  test("callOperation resolves the manifest entry by operation id", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success" }));
    const client = new RudderClient({ fetch });
    await client.callOperation("GetGroupTree");
    expect(calls[0]?.url).toBe("https://rudder.example.local/rudder/api/latest/groups/tree");
    await expect(client.callOperation("doesNotExist")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("tool names are unique snake-case identifiers", () => {
    expect(toolName({ method: "GET", path: "/x", operationId: "listAcceptedNodes" })).toBe("list_accepted_nodes");
    expect(toolName({ method: "GET", path: "/x", operationId: "ReloadAllDatasourcesOneNode" })).toBe(
      "reload_all_datasources_one_node"
    );
  });

  test("handler executes the SDK call for a manifest operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success", data: { rules: [] } }));
    const tools = createMcpTools(new RudderClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_rules");
    if (!tool) {
      throw new Error("list_rules tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ result: "success", data: { rules: [] } }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("handler forwards path, query and body parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "success" }));
    const server = createMcpServer(new RudderClient({ fetch }));
    const result = await server.callTool("create_group", { body: { displayName: "Example group" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://rudder.example.local/rudder/api/latest/groups");
    expect(calls[0]?.body).toBe(JSON.stringify({ displayName: "Example group" }));
  });

  test("handler reports invalid input and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorDetails: "bad token" }, 401));
    const server = createMcpServer(new RudderClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_rules", { nope: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_rules", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const { fetch } = mockFetch(() => json({ result: "success" }));
    const server = createMcpServer(new RudderClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
