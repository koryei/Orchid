import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "POST /v1/{name}:cancel",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits GET /v1/{name} and forwards filter params", async () => {
    const page = { operations: [{ name: "operations/abc", done: true }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listOperations({
      name: "operations",
      filter: "done=true",
      pageSize: 25,
      pageToken: "token-1",
    });
    expect(result.operations?.[0]?.name).toBe("operations/abc");
    expect(result.nextPageToken).toBe("next");
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://baremetalsolution.googleapis.com");
    expect(url.pathname).toBe("/v1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.body).toBeUndefined();
  });

  test("deleteOperation uses DELETE and encodes nested resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.deleteOperation("projects/p1/locations/l1/operations/o 1");
    const call = calls[0];
    expect(call?.method).toBe("DELETE");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/locations/l1/operations/o%201");
  });

  test("cancelOperation posts a JSON body to /v1/{name}:cancel", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation({ name: "operations/xyz", body: { reason: "user" }, key: "call-key" });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1/operations/xyz:cancel");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ reason: "user" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" })
        : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listOperations({ name: "operations" });
    expect(result.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("exhausted 503 retries surface an ApiError with parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: "operations" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteOperation("operations/abc")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ name: "operations" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listOperations({ name: "operations" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects path traversal segments and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(httpsClient.deleteOperation("../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["DELETE /v1/{name}", "GET /v1/{name}", "POST /v1/{name}:cancel"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ operations: [{ name: "operations/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({ name: "operations" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"operations":[{"name":"operations/1"}]}');
  });

  test("cancel_operation reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("cancel_operation", { name: "operations/abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
