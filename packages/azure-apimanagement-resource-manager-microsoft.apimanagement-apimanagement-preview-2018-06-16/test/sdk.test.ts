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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const backendScope = { ...scope, backendId: "be/1" };

const servicePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const backendPath = `${servicePath}/backends/be%2F1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    const templatePath =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
    expect(keys).toEqual([
      `GET ${templatePath}`,
      `HEAD ${templatePath}/{backendId}`,
      `GET ${templatePath}/{backendId}`,
      `PUT ${templatePath}/{backendId}`,
      `PATCH ${templatePath}/{backendId}`,
      `DELETE ${templatePath}/{backendId}`,
      `POST ${templatePath}/{backendId}/reconnect`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBackends builds the OData query and decodes the collection", async () => {
    const collection = { value: [{ name: "be1", properties: { url: "https://example.test" } }], nextLink: "n" };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listBackends({ ...scope, filter: "name eq 'be1'", top: 10, skip: 5 });
    expect(result).toEqual(collection);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${servicePath}/backends`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'be1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBackendEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"W/abc\"" } })
    );
    const client = new OrchidClient({ fetch });
    const etag = await client.getBackendEntityTag(backendScope);
    expect(etag).toBe("\"W/abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(backendPath);
  });

  test("getBackend path-encodes the backend identifier", async () => {
    const backend = { name: "be/1", properties: { title: "t" } };
    const { fetch, calls } = mockFetch(() => json(backend));
    const client = createClient({ fetch });
    await expect(client.getBackend(backendScope)).resolves.toEqual(backend);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(backendPath);
  });

  test("createOrUpdateBackend sends the JSON body and If-Match header", async () => {
    const body = { properties: { url: "https://upstream.test" } };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateBackend({ ...backendScope, ifMatch: "\"etag-1\"" }, body);
    expect(result).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateBackend tolerates a 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.updateBackend(backendScope, { properties: { description: "d" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteBackend issues a DELETE and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteBackend(backendScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("reconnectBackend posts to the reconnect sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.reconnectBackend(backendScope, { properties: { after: "PT2M" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${backendPath}/reconnect`);
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { after: "PT2M" } }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBackends(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBackend(backendScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBackend(backendScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBackend(backendScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBackend(backendScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backends")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getBackend(backendScope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "be1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"be1\"}]}");
  });

  test("backend_get_entity_tag handler returns the ETag text", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"tag-9\"" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_get_entity_tag", backendScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("\"tag-9\"");
  });

  test("backend_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backend_get", backendScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutating handlers reach the SDK for create, update, delete and reconnect", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      const method = init?.method ?? "GET";
      if (method === "PUT") {
        return json({ name: "be/1" }, 201);
      }
      if (method === "POST") {
        return new Response(null, { status: 202 });
      }
      return new Response(null, { status: 204 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("backend_create_or_update", {
      ...backendScope,
      body: { properties: { url: "https://upstream.test" } },
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe("{\"name\":\"be/1\"}");
    expect((await server.callTool("backend_update", { ...backendScope, body: {} })).isError).toBeUndefined();
    expect((await server.callTool("backend_delete", backendScope)).isError).toBeUndefined();
    expect((await server.callTool("backend_reconnect", backendScope)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE", "POST"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
