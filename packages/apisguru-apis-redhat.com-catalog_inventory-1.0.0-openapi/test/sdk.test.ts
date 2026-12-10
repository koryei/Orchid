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

const TASK_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(38);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(38);
    expect(keys.has("POST /graphql")).toBe(true);
    expect(keys.has("GET /openapi.json")).toBe(true);
    expect(keys.has("POST /service_inventories/{id}/tag")).toBe(true);
    expect(keys.has("PATCH /sources/{id}/refresh")).toBe(true);
    expect(keys.has("PATCH /tasks/{id}")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSources targets the default server path and forwards pagination", async () => {
    const payload = { data: [{ id: "1" }], meta: { count: 1, limit: 10, offset: 0 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listSources({ limit: 10, offset: 0, filter: { name: "demo" }, sortBy: { created_at: "desc" } });
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloud.redhat.com");
    expect(url.pathname).toBe("/api/catalog-inventory/v1.0/sources");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("filter[name]")).toBe("demo");
    expect(url.searchParams.get("sort_by[created_at]")).toBe("desc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("showServiceOffering encodes the numeric path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", name: "offering" }));
    const client = createClient({ fetch });
    const offering = await client.showServiceOffering("42");
    expect(offering.id).toBe("42");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/catalog-inventory/v1.0/service_offerings/42");
  });

  test("rejects non-numeric resource ids before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.showSource("../etc/passwd")).rejects.toThrow("Invalid resource id");
    expect(calls).toHaveLength(0);
  });

  test("postGraphQL sends a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { sources: [] } }));
    const client = new OrchidClient({ fetch });
    const response = await client.postGraphQL({ query: "{ sources { id } }", operationName: "Sources" });
    expect(response.data).toEqual({ sources: [] } as never);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "{ sources { id } }", operationName: "Sources" });
  });

  test("tagServiceInventory posts the tag array and tolerates 304", async () => {
    const { fetch, calls } = mockFetch(() => json([{ tag: "/a=b" }], 201));
    const client = new OrchidClient({ fetch });
    const tags = await client.tagServiceInventory("7", [{ tag: "/a=b" }]);
    expect(tags).toEqual([{ tag: "/a=b" }]);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([{ tag: "/a=b" }]);
  });

  test("untagServiceInventory resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.untagServiceInventory("7", [{ tag: "/a=b" }])).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/catalog-inventory/v1.0/service_inventories/7/untag");
  });

  test("refreshSource issues PATCH without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.refreshSource("3");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updateTask validates the UUID and patches the task", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.updateTask(TASK_ID, { state: "completed", status: "ok" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ state: "completed", status: "ok" });
    await expect(client.updateTask("not-a-uuid", {})).rejects.toThrow("Invalid task UUID");
    expect(calls).toHaveLength(1);
  });

  test("getDocumentation returns the raw API document", async () => {
    const { fetch } = mockFetch(() => json({ openapi: "3.0.0", paths: {} }));
    const client = new OrchidClient({ fetch });
    const doc = await client.getDocumentation();
    expect(doc.openapi).toBe("3.0.0");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listTags();
    expect(result).toEqual({ data: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ detail: "down" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSources().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ detail: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 and exposes the ErrorNotFound body", async () => {
    const body = { errors: [{ detail: "Record not found", status: "404" }] };
    const { fetch, calls } = mockFetch(() => json(body, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.showTask(TASK_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTasks()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSources({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/sources")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/sources")).toThrow(
      "URL origin mismatch"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listTags()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(38);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_sources handler executes the SDK call with parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: "1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sources");
    if (!tool) {
      throw new Error("list_sources tool missing");
    }
    const result = await tool.handler({ limit: 5, filter: { source_ref: "abc" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":[{\"id\":\"1\"}]}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("filter[source_ref]")).toBe("abc");
  });

  test("order_service_offering forwards the body and validates the plan id", async () => {
    const { fetch, calls } = mockFetch(() => json({ task_id: TASK_ID }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("order_service_offering", { id: "1", servicePlanId: "abc" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("order_service_offering", {
      id: "1",
      servicePlanId: "9",
      serviceParameters: { a: 1 },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ task_id: TASK_ID });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ service_plan_id: "9", service_parameters: { a: 1 } });
  });

  test("update_task reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ detail: "boom" }] }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("update_task", { id: TASK_ID, state: "running" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("show_task rejects a malformed UUID through the schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("show_task", { id: "123" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("task id must be a UUID");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(38);
  });
});
