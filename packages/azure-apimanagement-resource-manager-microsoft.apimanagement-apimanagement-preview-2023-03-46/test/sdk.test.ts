import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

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

function client(fetch: FetchLike, maxRetries = 0): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "apim-1",
    accessToken: "token-1",
    baseDelayMs: 1,
    maxRetries,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/namedValues`,
      `HEAD ${SERVICE_TEMPLATE}/namedValues/{namedValueId}`,
      `GET ${SERVICE_TEMPLATE}/namedValues/{namedValueId}`,
      `PUT ${SERVICE_TEMPLATE}/namedValues/{namedValueId}`,
      `PATCH ${SERVICE_TEMPLATE}/namedValues/{namedValueId}`,
      `DELETE ${SERVICE_TEMPLATE}/namedValues/{namedValueId}`,
      `POST ${SERVICE_TEMPLATE}/namedValues/{namedValueId}/listValue`,
      `POST ${SERVICE_TEMPLATE}/namedValues/{namedValueId}/refreshSecret`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/subscriptions/"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNamedValues forwards OData query params and the api-version", async () => {
    const page = { value: [{ name: "nv-1", properties: { displayName: "first" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const result = await client(fetch).listNamedValues({ top: 5, skip: 2, filter: "tags eq 'a'" });
    expect(result).toEqual(page as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/namedValues`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'a'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getNamedValueEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc"' } })
    );
    const etag = await client(fetch).getNamedValueEntityTag({ namedValueId: "nv-1" });
    expect(etag).toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/namedValues/nv-1`);
  });

  test("getNamedValue decodes the entity body", async () => {
    const entity = { id: "/nv-1", name: "nv-1", properties: { displayName: "first", secret: false } };
    const { fetch } = mockFetch(() => json(entity));
    await expect(client(fetch).getNamedValue({ namedValueId: "nv-1" })).resolves.toEqual(entity as never);
  });

  test("createOrUpdateNamedValue sends If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nv-1" }, 200, { ETag: '"1"' }));
    const result = await client(fetch).createOrUpdateNamedValue(
      { namedValueId: "nv-1", ifMatch: '"0"' },
      { properties: { displayName: "first", value: "v" } }
    );
    expect(result).toEqual({ name: "nv-1" } as never);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"0"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "first", value: "v" },
    });
  });

  test("createOrUpdateNamedValue surfaces an accepted long-running operation", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 202, headers: { location: "https://poll/1" } })
    );
    const result = await client(fetch).createOrUpdateNamedValue(
      { namedValueId: "nv-2" },
      { properties: { displayName: "second" } }
    );
    expect(result).toEqual({ status: 202, location: "https://poll/1" });
  });

  test("updateNamedValue patches the entity", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nv-1" }));
    await client(fetch).updateNamedValue(
      { namedValueId: "nv-1", ifMatch: '"2"' },
      { properties: { tags: ["x"] } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"2"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { tags: ["x"] } });
  });

  test("deleteNamedValue resolves on 204 and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      client(fetch).deleteNamedValue({ namedValueId: "nv-1", ifMatch: '"3"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"3"');
  });

  test("listNamedValueSecret posts to listValue", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "s3cret" }));
    await expect(client(fetch).listNamedValueSecret({ namedValueId: "nv-1" })).resolves.toEqual({
      value: "s3cret",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/namedValues/nv-1/listValue`);
  });

  test("refreshNamedValueSecret posts to refreshSecret", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nv-1" }));
    await expect(client(fetch).refreshNamedValueSecret({ namedValueId: "nv-1" })).resolves.toEqual({
      name: "nv-1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/namedValues/nv-1/refreshSecret`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    await expect(client(fetch, 2).listNamedValues()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const error = await client(fetch, 1)
      .getNamedValue({ namedValueId: "nv-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    await expect(client(fetch, 3).getNamedValue({ namedValueId: "missing" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const sdk = client(fetchImpl);
    await expect(sdk.listNamedValues({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const sdk = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => sdk.getNamedValue({ namedValueId: "nv-1" })).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("buildPath encodes path segments", () => {
    const sdk = createClient();
    expect(sdk.buildPath("/a/{id}/b", { id: "x y/z" })).toBe("/a/x%20y%2Fz/b");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("named_value_list_by_service handler executes the SDK call", async () => {
    const page = { value: [{ name: "nv-1" }] };
    const { fetch, calls } = mockFetch(() => json(page));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "named_value_list_by_service");
    if (!tool) {
      throw new Error("named_value_list_by_service tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(page));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("named_value_get returns the entity and named_value_list_value the secret", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/listValue") ? json({ value: "s3cret" }) : json({ name: "nv-1" })
    );
    const server = createMcpServer(client(fetch));
    const entity = await server.callTool("named_value_get", { namedValueId: "nv-1" });
    expect(entity.isError).toBeUndefined();
    expect(entity.content[0]?.text).toBe('{"name":"nv-1"}');
    const secret = await server.callTool("named_value_list_value", { namedValueId: "nv-1" });
    expect(secret.content[0]?.text).toBe('{"value":"s3cret"}');
  });

  test("write tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("named_value_update", { namedValueId: "nv-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("named_value_delete", {
      namedValueId: "nv-1",
      ifMatch: '"0"',
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("create, update and refresh tools hit their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nv-1" }));
    const server = createMcpServer(client(fetch));
    const created = await server.callTool("named_value_create_or_update", {
      namedValueId: "nv-1",
      displayName: "first",
      value: "v",
      tags: ["a"],
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("named_value_update", {
      namedValueId: "nv-1",
      ifMatch: '"1"',
      displayName: "second",
    });
    expect(updated.isError).toBeUndefined();
    const refreshed = await server.callTool("named_value_refresh_secret", {
      namedValueId: "nv-1",
    });
    expect(refreshed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname.split("/").slice(-1)[0])).toEqual([
      "nv-1",
      "nv-1",
      "refreshSecret",
    ]);
  });

  test("delete tool reports success and get_entity_tag returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"9"' } }));
    const server = createMcpServer(client(fetch));
    const tag = await server.callTool("named_value_get_entity_tag", { namedValueId: "nv-1" });
    expect(tag.content[0]?.text).toBe('{"etag":"\\"9\\""}');
    const deleted = await server.callTool("named_value_delete", {
      namedValueId: "nv-1",
      ifMatch: '"9"',
    });
    expect(deleted.content[0]?.text).toBe('{"deleted":true}');
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
