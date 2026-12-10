import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import {
  ACCOUNT_FILTERS_TEMPLATE,
  ACCOUNT_FILTER_TEMPLATE,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "../src/mcp";
import {
  ACCOUNT_NAME,
  ACCOUNT_PARAMS,
  ACCOUNT_PATH,
  API_VERSION,
  CREATE_BODY,
  FILTER,
  FILTER_NAME,
  FILTER_PARAMS,
  FILTER_PATH,
  FILTERS,
  FILTERS_PAGED,
  ODATA_ERROR,
  RG,
  SUB_ID,
  TRACKS,
  UPDATE_BODY,
} from "./fixtures";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: ACCOUNT_FILTERS_TEMPLATE,
      operationId: "AccountFilters_List",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect([...ids].sort()).toEqual([
      "AccountFilters_CreateOrUpdate",
      "AccountFilters_Delete",
      "AccountFilters_Get",
      "AccountFilters_List",
      "AccountFilters_Update",
    ]);
    expect(keys.has(`DELETE ${ACCOUNT_FILTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PATCH ${ACCOUNT_FILTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${ACCOUNT_FILTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${ACCOUNT_FILTER_TEMPLATE}`)).toBe(true);
    expect(ACCOUNT_FILTER_TEMPLATE.startsWith(ACCOUNT_FILTERS_TEMPLATE)).toBe(true);
    expect(ACCOUNT_PATH.startsWith(ACCOUNT_FILTERS_TEMPLATE.split("{")[0] ?? "")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("accountFiltersList hits the collection path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTERS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.accountFiltersList(ACCOUNT_PARAMS);
    expect(result).toEqual(FILTERS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("accountFiltersList surfaces the @odata.nextLink paging cursor", async () => {
    const { fetch } = mockFetch(() => json(FILTERS_PAGED));
    const client = createClient({ fetch });
    const page = await client.accountFiltersList(ACCOUNT_PARAMS);
    expect(page["@odata.nextLink"]).toBe("https://management.azure.com/next-page");
    expect(page.value).toHaveLength(1);
  });

  test("accountFiltersGet interpolates every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch });
    const result = await client.accountFiltersGet(FILTER_PARAMS);
    expect(result.name).toBe(FILTER_NAME);
    expect(result.properties?.tracks?.[0]?.trackSelections[0]?.property).toBe("Type");
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("accountFiltersDelete accepts the 204 NoContent response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.accountFiltersDelete(FILTER_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
  });

  test("accountFiltersCreateOrUpdate uses PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.accountFiltersCreateOrUpdate(FILTER_PARAMS, CREATE_BODY);
    expect(created.name).toBe(FILTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
  });

  test("accountFiltersUpdate uses PATCH with the updated track selections", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...FILTER, ...UPDATE_BODY }));
    const client = new OrchidClient({ fetch });
    const updated = await client.accountFiltersUpdate(FILTER_PARAMS, UPDATE_BODY);
    expect(updated.properties?.tracks).toEqual(UPDATE_BODY.properties?.tracks);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: ODATA_ERROR }, 429, { "Retry-After": "0" }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.accountFiltersGet(FILTER_PARAMS)).resolves.toEqual(FILTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: ODATA_ERROR }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.accountFiltersList(ACCOUNT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: ODATA_ERROR });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: ODATA_ERROR }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.accountFiltersGet(FILTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.accountFiltersList(ACCOUNT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Media", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(ACCOUNT_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(ACCOUNT_PATH).toString()).toContain(ACCOUNT_PATH);

    const { fetch } = mockFetch(() => json(FILTERS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.accountFiltersList(ACCOUNT_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortingClient.accountFiltersList(ACCOUNT_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("account_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FILTERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "account_filters_list");
    if (!tool) {
      throw new Error("account_filters_list tool missing");
    }
    const result = await tool.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTERS));
  });

  test("account_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: ODATA_ERROR }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("account_filters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      accountName: ACCOUNT_NAME,
      filterName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("account_filters_get", FILTER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("account_filters_create_or_update and account_filters_update round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("account_filters_create_or_update", {
      ...FILTER_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(FILTER_NAME);
    const updated = await server.callTool("account_filters_update", {
      ...FILTER_PARAMS,
      body: UPDATE_BODY,
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("account_filters_delete handler deletes through the MCP layer", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("account_filters_delete", FILTER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
  });

  test("track schema rejects unknown properties and accepts valid selections", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("account_filters_create_or_update", {
      ...FILTER_PARAMS,
      body: { properties: { tracks: [{ trackSelections: TRACKS[0]?.trackSelections, extra: 1 }] } },
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("account_filters_create_or_update", {
      ...FILTER_PARAMS,
      body: { properties: { tracks: TRACKS } },
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("accountfilters");
    expect(server.version).toBe("0.0.1");
  });
});
