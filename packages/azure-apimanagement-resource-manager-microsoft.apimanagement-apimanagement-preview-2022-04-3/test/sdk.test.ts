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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const configScope = { ...scope, portalConfigId: "default" };
const listPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const itemPath = `${listPath}/{portalConfigId}`;
const resolvedListPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalconfigs";
const resolvedItemPath = `${resolvedListPath}/default`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${listPath}`,
      `HEAD ${itemPath}`,
      `GET ${itemPath}`,
      `PATCH ${itemPath}`,
      `PUT ${itemPath}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("portalConfigListByService hits the collection with api-version and bearer auth", async () => {
    const collection = { value: [{ id: "cfg-1", name: "default" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, token: "token-1" });
    const result = await client.portalConfigListByService(scope);
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(resolvedListPath);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("portalConfigGetEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: 'W/"abc"' } })
    );
    const client = createClient({ fetch });
    const etag = await client.portalConfigGetEntityTag(configScope);
    expect(etag).toBe('W/"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(resolvedItemPath);
  });

  test("portalConfigGet decodes the configuration payload", async () => {
    const config = { id: "cfg-1", name: "default", properties: { enableBasicAuth: true } };
    const { fetch, calls } = mockFetch(() => json(config));
    const client = new OrchidClient({ fetch });
    const result = await client.portalConfigGet(configScope);
    expect(result).toEqual(config);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(resolvedItemPath);
  });

  test("portalConfigUpdate sends If-Match and the JSON body", async () => {
    const updated = { id: "cfg-1", properties: { enableBasicAuth: false } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const result = await client.portalConfigUpdate(
      configScope,
      { properties: { enableBasicAuth: false } },
      "etag-1"
    );
    expect(result).toEqual(updated);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { enableBasicAuth: false } }));
  });

  test("portalConfigCreateOrUpdate requires an If-Match value", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.portalConfigCreateOrUpdate(configScope, {}, "")).rejects.toThrow(
      "Missing required header: If-Match"
    );
    expect(calls).toHaveLength(0);
    const put = await client.portalConfigCreateOrUpdate(configScope, { properties: {} }, "*");
    expect(put).toEqual({});
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.portalConfigListByService(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const errorBody = { error: { code: "ServiceUnavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.portalConfigGet(configScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.portalConfigGet(configScope)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.portalConfigGet(configScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and empty path parameters", async () => {
    const client = new OrchidClient({});
    await expect(
      client.portalConfigGet({ ...configScope, portalConfigId: "../other" })
    ).rejects.toThrow("Invalid path parameter portalConfigId");
    await expect(
      client.portalConfigGet({ ...configScope, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.portalConfigListByService(scope)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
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
      client.portalConfigGet(configScope, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/portalconfigs")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${listPath}`,
      `HEAD ${itemPath}`,
      `GET ${itemPath}`,
      `PATCH ${itemPath}`,
      `PUT ${itemPath}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("portal_config_list_by_service handler executes the SDK call", async () => {
    const collection = { value: [{ id: "cfg-1" }] };
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_config_list_by_service");
    if (!tool) {
      throw new Error("portal_config_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(resolvedListPath);
  });

  test("portal_config_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("portal_config_get", { ...configScope, serviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("portal_config_get", configScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("portal_config_update forwards the If-Match header and body", async () => {
    const updated = { id: "cfg-1", properties: { enableBasicAuth: true } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("portal_config_update", {
      ...configScope,
      ifMatch: "",
      body: {},
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("portal_config_update", {
      ...configScope,
      ifMatch: "etag-9",
      body: { properties: { enableBasicAuth: true } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(updated));
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("portal_config_create_or_update and get_entity_tag tools execute", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response(null, { status: 200, headers: { ETag: "etag-head" } })
        : json({ id: "cfg-1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const head = await server.callTool("portal_config_get_entity_tag", configScope);
    expect(head.isError).toBeUndefined();
    expect(head.content[0]?.text).toBe("etag-head");
    const put = await server.callTool("portal_config_create_or_update", {
      ...configScope,
      ifMatch: "*",
      body: { properties: { enableBasicAuth: false } },
    });
    expect(put.isError).toBeUndefined();
    expect(put.content[0]?.text).toBe('{"id":"cfg-1"}');
    expect(calls[1]?.method).toBe("PUT");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
