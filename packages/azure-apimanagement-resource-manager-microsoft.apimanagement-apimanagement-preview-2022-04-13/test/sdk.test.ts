import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const revisionScope = { ...scope, portalRevisionId: "rev-1" };

const revisionsPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalRevisions";

describe("SDK endpoint manifest", () => {
  test("declares 5 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(5);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.method)).toEqual(["GET", "HEAD", "GET", "PUT", "PATCH"]);
  });
});

describe("ApiManagementClient", () => {
  test("lists portal revisions with filter, paging and api-version", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ name: "rev-1" }, { name: "rev-2" }], nextLink: "https://next" }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const page = await client.listPortalRevisions({ ...scope, filter: "name eq 'rev-1'", top: 2, skip: 1 });
    expect(page.value?.length).toBe(2);
    expect(page.nextLink).toBe("https://next");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(revisionsPath);
    expect(url.searchParams.get("$filter")).toBe("name eq 'rev-1'");
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("reads the entity tag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, headers: { etag: 'W/"abc"' } }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const tag = await client.getPortalRevisionEntityTag(revisionScope);
    expect(tag).toEqual({ etag: 'W/"abc"', status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${revisionsPath}/rev-1`);
  });

  test("gets a single portal revision", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "rev-1", properties: { isCurrent: true, status: "completed" } }) },
    ]);
    const client = new ApiManagementClient({ baseUrl: "https://management.azure.test", fetch });
    const revision = await client.getPortalRevision(revisionScope);
    expect(revision.properties?.isCurrent).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  test("creates a portal revision with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ name: "rev-1" }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const created = await client.createOrUpdatePortalRevision({
      ...revisionScope,
      body: { properties: { description: "first publish", isCurrent: false } },
    });
    expect(created.name).toBe("rev-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.description).toBe("first publish");
  });

  test("updates a portal revision with an If-Match header", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "rev-1" }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await client.updatePortalRevision({
      ...revisionScope,
      ifMatch: 'W/"abc"',
      body: { properties: { isCurrent: true } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("if-match")).toBe('W/"abc"');
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await client.getPortalRevision({ ...scope, portalRevisionId: "rev 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${revisionsPath}/rev%201`);
    expect(() => buildUrl("https://management.azure.test", "/portalRevisions/{id}", { id: "../admin" })).toThrow();
    expect(() => buildUrl("https://management.azure.test", "/portalRevisions/{id}", {})).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ name: "rev-1" }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const revision = await client.getPortalRevision(revisionScope);
    expect(revision.name).toBe("rev-1");
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 throttling", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" } },
      { body: JSON.stringify({ value: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const page = await client.listPortalRevisions(scope);
    expect(page.value).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const failure = client.getPortalRevision(revisionScope);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, bearerToken: "token-1" });
    await client.getPortalRevision(revisionScope);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-1");
    expect(() => createClient({ bearerToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getPortalRevision(revisionScope)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "rev-1", properties: { isCurrent: true } }) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const result = await callTool("apim_portalRevision_get", revisionScope, context);
    expect(result).toEqual({ name: "rev-1", properties: { isCurrent: true } });
    expect(calls[0]?.url.includes(`${revisionsPath}/rev-1`)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://management.azure.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("apim_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("apim_portalRevision_get", { ...revisionScope, portalRevisionId: "" }, context)).rejects.toThrow();
    await expect(callTool("apim_portalRevision_get", { ...revisionScope, extra: 1 }, context)).rejects.toThrow();
    await expect(callTool("apim_portalRevision_update", revisionScope, context)).rejects.toThrow();
  });

  test("updates a revision through the tool registry with an ETag", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "rev-1" }) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    await callTool(
      "apim_portalRevision_update",
      { ...revisionScope, ifMatch: 'W/"abc"', body: { properties: { isCurrent: true } } },
      context
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("if-match")).toBe('W/"abc"');
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.isCurrent).toBe(true);
  });

  test("lists revisions through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [{ name: "rev-1" }] }) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const page = await callTool("apim_portalRevision_listByService", { ...scope, top: 1 }, context);
    expect(page).toEqual({ value: [{ name: "rev-1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });
});
