import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SERVICE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const DOC = { ...SERVICE, documentationId: "doc-1" };
const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/documentations";
const DOC_PATH = `${SERVICE_PATH}/doc-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path.split("/documentations")[1] ?? ""}`)).toEqual([
      "GET ",
      "HEAD /{documentationId}",
      "GET /{documentationId}",
      "PUT /{documentationId}",
      "PATCH /{documentationId}",
      "DELETE /{documentationId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Documentation_"))).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listByService sends OData query parameters and returns the collection", async () => {
    const collection = { value: [{ name: "doc-1", properties: { title: "T" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.listByService({ ...SERVICE, filter: "name eq 'doc-1'", top: 5, skip: 1 });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("$filter")).toBe("name eq 'doc-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEntityTag issues HEAD and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } })
    );
    const client = createClient({ fetch });
    const etag = await client.getEntityTag(DOC);
    expect(etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DOC_PATH);
  });

  test("get decodes a documentation entity", async () => {
    const entity = {
      id: "id-1",
      name: "doc-1",
      type: "Microsoft.ApiManagement/service/documentations",
      properties: { title: "Docs" },
    };
    const { fetch, calls } = mockFetch(() => json(entity));
    const client = new OrchidClient({ fetch });
    await expect(client.get(DOC)).resolves.toEqual(entity);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("createOrUpdate PUTs the body and forwards If-Match", async () => {
    const body = { properties: { title: "New", content: "# hello" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "doc-1" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate(DOC, body, { ifMatch: "\"etag-1\"" });
    expect(created.name).toBe("doc-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("update PATCHes only the supplied properties", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "doc-1", properties: { title: "Updated" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.update(DOC, { properties: { title: "Updated" } });
    expect(updated.properties?.title).toBe("Updated");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ properties: { title: "Updated" } });
  });

  test("delete resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete(DOC, { ifMatch: "\"etag-2\"" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-2\"");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByService(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(DOC).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(DOC)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(DOC)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(DOC, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols, cross-origin URLs and missing path parameters", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/documentations")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/documentations", { top: 1, skip: undefined }).toString()).toBe(
      "https://management.azure.com/documentations?top=1"
    );
    const incomplete = { ...SERVICE } as unknown as typeof DOC;
    await expect(client.get(incomplete)).rejects.toThrow("Missing path parameter: documentationId");
  });

  test("escapes path parameters so traversal segments cannot escape the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.get({ ...SERVICE, documentationId: "../../secrets" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.startsWith(SERVICE_PATH)).toBe(true);
    expect(url.pathname).toBe(`${SERVICE_PATH}/..%2F..%2Fsecrets`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path.split("/documentations")[1] ?? ""}`);
    expect(keys).toEqual([
      "GET ",
      "HEAD /{documentationId}",
      "GET /{documentationId}",
      "PUT /{documentationId}",
      "PATCH /{documentationId}",
      "DELETE /{documentationId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("documentation_get handler executes the SDK call", async () => {
    const entity = { name: "doc-1", properties: { title: "T" } };
    const { fetch } = mockFetch(() => json(entity));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "documentation_get");
    if (!tool) {
      throw new Error("documentation_get tool missing");
    }
    const result = await tool.handler(DOC);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(entity);
  });

  test("documentation_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("documentation_create_or_update", {
      ...DOC,
      body: { properties: { unknownField: true } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("documentation_create_or_update", {
      ...DOC,
      body: { properties: { title: "x" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("documentation_delete and documentation_get_entity_tag handlers run", async () => {
    const { fetch } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "\"tag\"" } })
        : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tag = await server.callTool("documentation_get_entity_tag", DOC);
    expect(tag.isError).toBeUndefined();
    expect(tag.content[0]?.text).toBe("\"tag\"");
    const removed = await server.callTool("documentation_delete", DOC);
    expect(removed.isError).toBeUndefined();
    expect(JSON.parse(removed.content[0]?.text ?? "null")).toEqual({ deleted: true });
  });

  test("documentation_list_by_service handler forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("documentation_list_by_service", { ...SERVICE, top: 2 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
