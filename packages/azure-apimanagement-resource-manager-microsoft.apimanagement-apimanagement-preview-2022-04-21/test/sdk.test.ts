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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const backendId = "backend-1";

const templateBase =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";

const basePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/backends";

const expectedManifest = [
  `GET ${templateBase}`,
  `HEAD ${templateBase}/{backendId}`,
  `GET ${templateBase}/{backendId}`,
  `PUT ${templateBase}/{backendId}`,
  `PATCH ${templateBase}/{backendId}`,
  `DELETE ${templateBase}/{backendId}`,
  `POST ${templateBase}/{backendId}/reconnect`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(expectedManifest);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBackends sends api-version, bearer auth and paging query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: backendId }], count: 1 }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listBackends(scope, { $top: 5, $skip: 2, $filter: "name eq 'x'" });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(basePath);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBackend reads the entity and getBackendEntityTag returns the ETag", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: backendId, properties: { url: "https://upstream.test" } })
        : new Response(null, { status: 200, headers: { ETag: "etag-42" } })
    );
    const client = createClient({ fetch });
    const backend = await client.getBackend({ ...scope, backendId });
    expect(backend.properties?.url).toBe("https://upstream.test");
    const etag = await client.getBackendEntityTag({ ...scope, backendId });
    expect(etag).toBe("etag-42");
    expect(calls[1]?.method).toBe("HEAD");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${basePath}/${backendId}`);
  });

  test("createOrUpdateBackend issues PUT with If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: backendId }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateBackend(
      { ...scope, backendId },
      { properties: { url: "https://upstream.test", protocol: "http" } },
      { ifMatch: "etag-1" }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { url: "https://upstream.test", protocol: "http" },
    });
  });

  test("updateBackend issues PATCH and deleteBackend issues DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: backendId }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.updateBackend(
      { ...scope, backendId },
      { properties: { title: "renamed" } },
      { ifMatch: "etag-2" }
    );
    await client.deleteBackend({ ...scope, backendId }, { ifMatch: "etag-3" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-3");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${basePath}/${backendId}`);
  });

  test("reconnectBackend posts the optional timeout body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.reconnectBackend({ ...scope, backendId }, { properties: { after: "PT2M" } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/${backendId}/reconnect`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { after: "PT2M" } });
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
    const error = await client.getBackend({ ...scope, backendId }).catch((err: unknown) => err);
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
    await expect(client.listBackends(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBackend({ ...scope, backendId })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getBackend({ ...scope, backendId }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks CRLF header injection and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listBackends(scope)).rejects.toThrow("Invalid CRLF sequence");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/backends")).toThrow("Unsupported protocol");
  });

  test("encodes path segments to block traversal", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(
      `/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/${encodeURIComponent(
        "../apim"
      )}/backends`
    );
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/..%2Fapim/backends"
    );
    expect(() => client.buildUrl("/backends", {})).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(expectedManifest);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: backendId }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler({ ...scope, $top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: backendId }] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("backend_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { ...scope });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backend_get", { ...scope, backendId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("backend_delete and backend_reconnect handlers run against the mock", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 202 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("backend_delete", {
      ...scope,
      backendId,
      ifMatch: "etag-1",
    });
    const reconnected = await server.callTool("backend_reconnect", {
      ...scope,
      backendId,
      body: { properties: { after: "PT2M" } },
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(reconnected.content[0]?.text).toBe("reconnect accepted");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
