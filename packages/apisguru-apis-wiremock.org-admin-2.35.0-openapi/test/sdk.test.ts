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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const EXPECTED_ENDPOINTS = [
  "GET /__admin/mappings",
  "POST /__admin/mappings",
  "DELETE /__admin/mappings",
  "POST /__admin/mappings/find-by-metadata",
  "POST /__admin/mappings/import",
  "POST /__admin/mappings/remove-by-metadata",
  "POST /__admin/mappings/reset",
  "POST /__admin/mappings/save",
  "GET /__admin/mappings/{stubMappingId}",
  "PUT /__admin/mappings/{stubMappingId}",
  "DELETE /__admin/mappings/{stubMappingId}",
  "POST /__admin/near-misses/request",
  "POST /__admin/near-misses/request-pattern",
  "POST /__admin/recordings/snapshot",
  "POST /__admin/recordings/start",
  "GET /__admin/recordings/status",
  "POST /__admin/recordings/stop",
  "GET /__admin/requests",
  "DELETE /__admin/requests",
  "POST /__admin/requests/count",
  "POST /__admin/requests/find",
  "POST /__admin/requests/remove",
  "POST /__admin/requests/remove-by-metadata",
  "POST /__admin/requests/reset",
  "GET /__admin/requests/unmatched",
  "GET /__admin/requests/unmatched/near-misses",
  "GET /__admin/requests/{requestId}",
  "DELETE /__admin/requests/{requestId}",
  "POST /__admin/reset",
  "GET /__admin/scenarios",
  "POST /__admin/scenarios/reset",
  "POST /__admin/settings",
  "POST /__admin/shutdown",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(EXPECTED_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getStubMappings forwards pagination and decodes the envelope", async () => {
    const payload = { mappings: [{ id: "abc", priority: 1 }], meta: { total: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "http://wiremock.test" });
    const result = await client.getStubMappings({ limit: 10, offset: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/__admin/mappings");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createStubMapping sends a JSON body and returns the created stub", async () => {
    const created = { id: "76ada7b0", request: { method: "GET", url: "/some/thing" }, response: { status: 200 } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createStubMapping({ request: { method: "GET" }, response: { status: 200 } });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ request: { method: "GET" }, response: { status: 200 } });
  });

  test("path parameters are encoded into the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a b/c" }));
    const client = new OrchidClient({ fetch });
    await client.getStubMapping("a b/c");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/__admin/mappings/a%20b%2Fc");
    expect(() => client.buildUrl("/__admin/mappings/")).not.toThrow();
    await expect(client.getStubMapping("")).rejects.toThrow("stubMappingId is required");
  });

  test("deleteAllStubMappings handles an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAllStubMappings()).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("countRequests posts a pattern and parses the count", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 4 }));
    const client = new OrchidClient({ fetch });
    const result = await client.countRequests({ method: "POST", url: "/resource" });
    expect(result).toEqual({ count: 4 });
    expect(calls[0]?.url).toBe("http://localhost:8080/__admin/requests/count");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ method: "POST", url: "/resource" });
  });

  test("getRequests serialises limit and since query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ requests: [], meta: { total: 0 } }));
    const client = new OrchidClient({ fetch });
    await client.getRequests({ limit: "10", since: "2016-10-05T12:33:01.000Z" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/__admin/requests");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("since")).toBe("2016-10-05T12:33:01.000Z");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "Stopped" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRecordingStatus()).resolves.toEqual({ status: "Stopped" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getScenarios().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getStubMapping("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getScenarios()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.shutdown({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps protocol-relative paths same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/__admin/mappings")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "http://localhost:8080" });
    expect(client.buildUrl("//evil.test/__admin/mappings").origin).toBe("http://localhost:8080");
    expect(client.buildUrl("relative/path").pathname).toBe("/relative/path");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nHost: evil" } });
    await expect(client.getScenarios()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("get_stub_mappings handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ mappings: [{ id: "one" }], meta: { total: 1 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_stub_mappings");
    if (!tool) {
      throw new Error("get_stub_mappings tool missing");
    }
    const result = await tool.handler({ limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"mappings":[{"id":"one"}],"meta":{"total":1}}');
  });

  test("create_stub_mapping forwards the body and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "new" }, 201) : json({ message: "bad request" }, 400)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ok = await server.callTool("create_stub_mapping", { body: { request: { method: "GET" } } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"id":"new"}');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ request: { method: "GET" } });
    const failure = await server.callTool("create_stub_mapping", { body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("path parameter tool validates input and calls the encoded URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc", request: { url: "/x" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_request", { requestId: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_request", { requestId: "abc" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/__admin/requests/abc");
  });

  test("no-content tools return an ok marker", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reset_scenarios", {});
    expect(result).toEqual({ content: [{ type: "text", text: "ok" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://localhost:8080/__admin/scenarios/reset");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-wiremock.org-admin-2.35.0-openapi");
  });
});
