import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  NAMED_VALUE,
  NAMED_VALUE_ID,
  NAMED_VALUE_PAGE,
  NAMED_VALUE_PATH,
  NAMED_VALUE_REFRESH_SECRET_PATH,
  NAMED_VALUE_SECRET_PATH,
  NAMED_VALUE_TEMPLATE,
  NAMED_VALUES_PATH,
  NAMED_VALUES_TEMPLATE,
  NEXT_PAGE,
  RESOURCE_GROUP,
  SECRET_VALUE,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";
import { MCP_SERVER } from "../src/index";

interface Recorded {
  url: URL;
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
      url,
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

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const ID_PARAMS = { ...SCOPE, namedValueId: NAMED_VALUE_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${NAMED_VALUES_TEMPLATE}`,
      `DELETE ${NAMED_VALUE_TEMPLATE}`,
      `GET ${NAMED_VALUE_TEMPLATE}`,
      `HEAD ${NAMED_VALUE_TEMPLATE}`,
      `PATCH ${NAMED_VALUE_TEMPLATE}`,
      `PUT ${NAMED_VALUE_TEMPLATE}`,
      `POST ${NAMED_VALUE_TEMPLATE}/listValue`,
      `POST ${NAMED_VALUE_TEMPLATE}/refreshSecret`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "NamedValue_ListByService",
      "NamedValue_Delete",
      "NamedValue_Get",
      "NamedValue_GetEntityTag",
      "NamedValue_Update",
      "NamedValue_CreateOrUpdate",
      "NamedValue_ListValue",
      "NamedValue_RefreshSecret",
    ]);
  });
});

describe("OrchidClient", () => {
  test("namedValueListByService hits the collection path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.namedValueListByService(SCOPE);
    expect(result).toEqual(NAMED_VALUE_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(NAMED_VALUES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards $filter, $top, $skip and isKeyVaultRefreshFailed query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NEXT_PAGE));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    const result = await client.namedValueListByService({
      ...SCOPE,
      filter: "displayName eq 'p'",
      top: 10,
      skip: 5,
      isKeyVaultRefreshFailed: true,
    });
    expect(result.nextLink).toBe("https://management.azure.com/next-page");
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("displayName eq 'p'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("isKeyVaultRefreshFailed")).toBe("true");
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("namedValueGet returns the contract and omits undefined optionals", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE));
    const client = new OrchidClient({ fetch });
    const result = await client.namedValueGet(ID_PARAMS);
    expect(result.properties?.displayName).toBe("prop3name");
    expect(calls[0]?.url.pathname).toBe(NAMED_VALUE_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
  });

  test("namedValueDelete sends If-Match and resolves empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.namedValueDelete(ID_PARAMS, { ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("namedValueDelete rejects when If-Match is missing", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.namedValueDelete(ID_PARAMS)).rejects.toThrow("If-Match header is required");
    expect(calls).toHaveLength(0);
  });

  test("namedValueGetEntityTag exposes the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const client = new OrchidClient({ fetch });
    const headers = await client.namedValueGetEntityTag(ID_PARAMS);
    expect(headers.get("ETag")).toBe("abc");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("namedValueUpdate PATCHes a JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "prop3name" } };
    await client.namedValueUpdate(ID_PARAMS, body, { ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("namedValueUpdate requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE));
    const client = new OrchidClient({ fetch });
    await expect(client.namedValueUpdate(ID_PARAMS, {})).rejects.toThrow("If-Match header is required");
    expect(calls).toHaveLength(0);
  });

  test("namedValueCreateOrUpdate PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "prop3name", value: "propValue" } };
    const result = await client.namedValueCreateOrUpdate(ID_PARAMS, body);
    expect(result.name).toBe(NAMED_VALUE_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("namedValueListValue POSTs to the listValue path", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET_VALUE));
    const client = new OrchidClient({ fetch });
    const result = await client.namedValueListValue(ID_PARAMS);
    expect(result.value).toBe("propValue");
    expect(calls[0]?.url.pathname).toBe(NAMED_VALUE_SECRET_PATH);
    expect(calls[0]?.method).toBe("POST");
  });

  test("namedValueRefreshSecret POSTs to the refreshSecret path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE));
    const client = new OrchidClient({ fetch });
    const result = await client.namedValueRefreshSecret(ID_PARAMS);
    expect(result.properties?.displayName).toBe("prop3name");
    expect(calls[0]?.url.pathname).toBe(NAMED_VALUE_REFRESH_SECRET_PATH);
    expect(calls[0]?.method).toBe("POST");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.namedValueListByService(SCOPE);
    await client.namedValueListByService(SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(NAMED_VALUE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.namedValueGet(ID_PARAMS)).resolves.toEqual(NAMED_VALUE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.namedValueGet(ID_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.namedValueGet(ID_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.namedValueGet(ID_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(NAMED_VALUE_TEMPLATE, { ...ID_PARAMS, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(NAMED_VALUE_TEMPLATE, { ...ID_PARAMS, namedValueId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(NAMED_VALUE_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(NAMED_VALUES_TEMPLATE, SCOPE)).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(NAMED_VALUE));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.namedValueGet(ID_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.namedValueGet(ID_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${NAMED_VALUES_TEMPLATE}`,
      `DELETE ${NAMED_VALUE_TEMPLATE}`,
      `GET ${NAMED_VALUE_TEMPLATE}`,
      `HEAD ${NAMED_VALUE_TEMPLATE}`,
      `PATCH ${NAMED_VALUE_TEMPLATE}`,
      `PUT ${NAMED_VALUE_TEMPLATE}`,
      `POST ${NAMED_VALUE_TEMPLATE}/listValue`,
      `POST ${NAMED_VALUE_TEMPLATE}/refreshSecret`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("named_value_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "named_value_list_by_service");
    if (!tool) {
      throw new Error("named_value_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NAMED_VALUE_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("mutating handlers reach their SDK methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "v1" } })
        : init?.method === "POST"
          ? json(SECRET_VALUE)
          : init?.method === "DELETE"
            ? new Response(null, { status: 204 })
            : json(NAMED_VALUE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const props = { displayName: "prop3name", value: "propValue" };

    const created = await server.callTool("named_value_create_or_update", { ...ID_PARAMS, properties: props });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("named_value_update", { ...ID_PARAMS, properties: props });
    expect(updated.isError).toBeUndefined();
    const etag = await server.callTool("named_value_get_entity_tag", ID_PARAMS);
    expect(etag.content[0]?.text).toBe(JSON.stringify({ etag: "v1" }));
    const secret = await server.callTool("named_value_list_value", ID_PARAMS);
    expect(secret.content[0]?.text).toBe(JSON.stringify(SECRET_VALUE));
    const refreshed = await server.callTool("named_value_refresh_secret", ID_PARAMS);
    expect(refreshed.isError).toBeUndefined();
    const deleted = await server.callTool("named_value_delete", ID_PARAMS);
    expect(deleted.content[0]?.text).toBe("deleted");

    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "HEAD", "POST", "POST", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(calls[5]?.headers.get("If-Match")).toBe("*");
    expect(calls[4]?.url.pathname).toBe(NAMED_VALUE_REFRESH_SECRET_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("named_value_get", { ...ID_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("named_value_get", ID_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NAMED_VALUE_PAGE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-37"
    );
    expect(MCP_SERVER.listTools()).toHaveLength(8);
  });
});
