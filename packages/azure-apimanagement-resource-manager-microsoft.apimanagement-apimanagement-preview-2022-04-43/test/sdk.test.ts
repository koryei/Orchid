import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_SERVER, MCP_TOOLS, createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const VERSION_SET = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/apiVersionSets/vs1",
  name: "vs1",
  type: "Microsoft.ApiManagement/service/apiVersionSets",
  displayName: "Version Set One",
  versioningScheme: "Segment",
  description: "Groups APIs by segment version",
};

const SERVICE = { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" };
const VERSION_SET_PARAMS = { ...SERVICE, versionSetId: "vs1" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all six OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets"
    );
    expect(keys).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}"
    );
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one to one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("lists version sets with OData query parameters and api-version", async () => {
    const mock = makeFetch([jsonResponse({ count: 1, value: [VERSION_SET] })]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.apiVersionSetListByService(SERVICE, { filter: "displayName eq 'a'", top: 5, skip: 2 });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.displayName).toBe("Version Set One");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/apiVersionSets"
    );
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("gets a version set by identifier", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET)]);
    const client = new OrchidClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.apiVersionSetGet(VERSION_SET_PARAMS);

    expect(result.name).toBe("vs1");
    expect(result.versioningScheme).toBe("Segment");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.endsWith("/apiVersionSets/vs1")).toBe(true);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("head request returns the ETag header", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"etag-value"' })]);
    const client = createClient({ fetch: mock.fetch });
    const etag = await client.apiVersionSetGetEntityTag(VERSION_SET_PARAMS);

    expect(etag).toBe('"etag-value"');
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("creates or updates a version set with a JSON body and optional If-Match", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET, 200), jsonResponse(VERSION_SET, 201)]);
    const client = createClient({ fetch: mock.fetch });
    await client.apiVersionSetCreateOrUpdate(
      VERSION_SET_PARAMS,
      { displayName: "Version Set One", versioningScheme: "Segment" },
      '"if-match-etag"'
    );
    await client.apiVersionSetCreateOrUpdate(VERSION_SET_PARAMS, {
      displayName: "Version Set One",
      versioningScheme: "Segment",
    });

    const first = mock.calls[0];
    expect(first?.method).toBe("PUT");
    expect(first?.headers.get("If-Match")).toBe('"if-match-etag"');
    expect(first?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(first?.body ?? "{}");
    expect(body.displayName).toBe("Version Set One");
    expect(body.versioningScheme).toBe("Segment");
    expect(mock.calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("patches a version set requiring If-Match", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.apiVersionSetUpdate(
      VERSION_SET_PARAMS,
      { description: "updated" },
      '"patch-etag"'
    );

    expect(result.displayName).toBe("Version Set One");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("If-Match")).toBe('"patch-etag"');
    expect(JSON.parse(call?.body ?? "{}").description).toBe("updated");
  });

  test("deletes a version set and resolves without a payload", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.apiVersionSetDelete(VERSION_SET_PARAMS, '"delete-etag"');

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe('"delete-etag"');
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" }), jsonResponse(VERSION_SET)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.apiVersionSetGet(VERSION_SET_PARAMS);

    expect(result.name).toBe("vs1");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a path traversal attempt in a path parameter", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.apiVersionSetGet({ ...SERVICE, versionSetId: "../../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF sequence in a header value", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "value\r\nInjected: 1" } });

    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ value: [VERSION_SET] })]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "ApiVersionSet_ListByService");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ ...SERVICE, top: 10 });
    expect(parsed?.success).toBe(true);
    if (!tool || !parsed || !parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Version Set One");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("get tool returns the serialized version set", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET)]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "ApiVersionSet_Get");
    if (!tool) return;

    const result = await tool.handler(VERSION_SET_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("vs1");
  });

  test("delete tool reports success text", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "ApiVersionSet_Delete");
    if (!tool) return;

    const result = await tool.handler({ ...VERSION_SET_PARAMS, ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("Api Version Set deleted");
  });

  test("schema rejects unknown properties and empty identifiers", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "ApiVersionSet_Get");
    expect(tool?.inputSchema.safeParse({ ...VERSION_SET_PARAMS, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...VERSION_SET_PARAMS, versionSetId: "" }).success).toBe(false);
  });

  test("handler surfaces an ApiError as an isError result", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 500), jsonResponse({ error: "boom" }, 500), jsonResponse({ error: "boom" }, 500)]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 }));
    const tool = tools.find((entry) => entry.operationId === "ApiVersionSet_GetEntityTag");
    if (!tool) return;

    const result = await tool.handler(VERSION_SET_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  test("server dispatches callTool by name and rejects unknown tools", async () => {
    const mock = makeFetch([jsonResponse(VERSION_SET)]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "ApiVersionSet_Get");
    expect(MCP_SERVER.listTools().length).toBe(6);
    expect(tool).toBeDefined();

    const unknown = await MCP_SERVER.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
