import { describe, expect, test, beforeEach } from "bun:test";
import { createClient, SDK_ENDPOINTS, SdkError, type ClientConfig } from "../src/client";
import { createMcpServer, createMcpTools, MCP_TOOLS } from "../src/mcp";

const PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
  identityProviderName: "facebook",
};

const COLLECTION_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

interface MockState {
  calls: Recorded[];
  queue: Response[];
  index: number;
}

const state: MockState = { calls: [], queue: [], index: 0 };

const json = (status: number, payload: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const next = (): Response => {
  const queued = state.queue[state.index];
  if (state.index < state.queue.length - 1) state.index += 1;
  if (!queued) return json(200, { value: [] });
  return queued;
};

const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const headers = new Headers(init?.headers);
  state.calls.push({
    method: (init?.method ?? "GET").toUpperCase(),
    url,
    headers,
    body: typeof init?.body === "string" ? init.body : null,
  });
  return next();
}) as unknown as typeof fetch;

const config = (overrides: ClientConfig = {}): ClientConfig => ({
  baseUrl: "https://mock.azure.test",
  fetch: mockFetch,
  maxRetries: 0,
  retryBaseMs: 1,
  ...overrides,
});

const lastCall = (): Recorded => {
  const call = state.calls[state.calls.length - 1];
  if (!call) throw new Error("no call recorded");
  return call;
};

beforeEach(() => {
  state.calls = [];
  state.queue = [];
  state.index = 0;
});

describe("SDK_ENDPOINTS parity", () => {
  test("exposes every IdentityProvider operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(7);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(ids).toContain("IdentityProvider_ListByService");
    expect(ids).toContain("IdentityProvider_GetEntityTag");
    expect(ids).toContain("IdentityProvider_Get");
    expect(ids).toContain("IdentityProvider_CreateOrUpdate");
    expect(ids).toContain("IdentityProvider_Update");
    expect(ids).toContain("IdentityProvider_Delete");
    expect(ids).toContain("IdentityProvider_ListSecrets");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.path.startsWith("/subscriptions/{subscriptionId}/resourceGroups/")).toBe(true);
    }
  });
});

describe("SDK client", () => {
  test("list builds the collection URL with api-version and parses JSON", async () => {
    state.queue = [json(200, { value: [{ name: "facebook" }], nextLink: null })];
    const client = createClient(config());
    const response = await client.IdentityProvider_ListByService({
      path: COLLECTION_PARAMS,
      query: { $top: 5 },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.url).toContain(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/identityProviders"
    );
    expect(call.url).toContain("api-version=2021-04-01-preview");
    expect(call.url).toContain("%24top=5");
  });

  test("get targets the named provider and surfaces the ETag header", async () => {
    state.queue = [json(200, { name: "facebook" }, { etag: 'W/"abc"' })];
    const client = createClient(config());
    const response = await client.IdentityProvider_Get({ path: PARAMS });
    expect(response.headers.get("etag")).toBe('W/"abc"');
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.url).toContain("/identityProviders/facebook?");
  });

  test("head request returns entity tag without a body", async () => {
    state.queue = [new Response(null, { status: 200, headers: { etag: 'W/"tag"' } })];
    const client = createClient(config());
    const response = await client.IdentityProvider_GetEntityTag({ path: PARAMS });
    expect(response.status).toBe(200);
    expect(response.text).toBe("");
    expect(response.data).toBeUndefined();
    expect(lastCall().method).toBe("HEAD");
  });

  test("createOrUpdate PUTs a JSON body with If-Match header", async () => {
    state.queue = [json(201, { name: "facebook" }, { etag: 'W/"new"' })];
    const client = createClient(config());
    const response = await client.IdentityProvider_CreateOrUpdate({
      path: PARAMS,
      headers: { "If-Match": "*" },
      body: { properties: { clientId: "id", clientSecret: "secret" } },
    });
    expect(response.status).toBe(201);
    const call = lastCall();
    expect(call.method).toBe("PUT");
    expect(call.headers.get("if-match")).toBe("*");
    expect(call.headers.get("content-type")).toContain("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      properties: { clientId: "id", clientSecret: "secret" },
    });
  });

  test("update PATCHes and delete DELETEs the provider", async () => {
    state.queue = [json(200, { name: "facebook" }), new Response(null, { status: 204 })];
    const client = createClient(config());
    await client.IdentityProvider_Update({
      path: PARAMS,
      headers: { "If-Match": 'W/"1"' },
      body: { properties: { clientId: "id2" } },
    });
    expect(lastCall().method).toBe("PATCH");
    const deleted = await client.IdentityProvider_Delete({
      path: PARAMS,
      headers: { "If-Match": 'W/"1"' },
    });
    expect(deleted.status).toBe(204);
    expect(lastCall().method).toBe("DELETE");
  });

  test("listSecrets POSTs to the listSecrets sub-resource", async () => {
    state.queue = [json(200, { clientSecret: "s3cr3t" })];
    const client = createClient(config());
    const response = await client.IdentityProvider_ListSecrets({ path: PARAMS });
    expect((response.data as { clientSecret: string }).clientSecret).toBe("s3cr3t");
    const call = lastCall();
    expect(call.method).toBe("POST");
    expect(call.url).toContain("/identityProviders/facebook/listSecrets?");
  });

  test("retries 429 honoring Retry-After then succeeds", async () => {
    state.queue = [
      json(429, { message: "slow down" }, { "retry-after": "0" }),
      json(200, { value: [] }),
    ];
    const client = createClient(config({ maxRetries: 2 }));
    const response = await client.IdentityProvider_ListByService({ path: COLLECTION_PARAMS });
    expect(response.status).toBe(200);
    expect(state.calls).toHaveLength(2);
  });

  test("throws SdkError with status and body on failure", async () => {
    state.queue = [json(404, { error: { code: "NotFound" } })];
    const client = createClient(config());
    let caught: unknown;
    try {
      await client.IdentityProvider_Get({ path: PARAMS });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SdkError);
    const sdkError = caught as SdkError;
    expect(sdkError.status).toBe(404);
    expect(sdkError.body).toContain("NotFound");
  });

  test("rejects missing path parameters", async () => {
    const client = createClient(config());
    let caught: unknown;
    try {
      await client.IdentityProvider_Get({
        path: { subscriptionId: "s", resourceGroupName: "r", serviceName: "svc" } as never,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SdkError);
    expect((caught as SdkError).message).toContain("identityProviderName");
    expect(state.calls).toHaveLength(0);
  });

  test("attaches bearer token resolved once from async provider", async () => {
    state.queue = [json(200, { value: [] }), json(200, { value: [] })];
    let resolutions = 0;
    const client = createClient(
      config({
        token: async () => {
          resolutions += 1;
          return "tok-1";
        },
      })
    );
    await Promise.all([
      client.IdentityProvider_ListByService({ path: COLLECTION_PARAMS }),
      client.IdentityProvider_ListByService({ path: COLLECTION_PARAMS }),
    ]);
    expect(lastCall().headers.get("authorization")).toBe("Bearer tok-1");
    expect(resolutions).toBe(1);
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("input schema rejects unknown parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "IdentityProvider_Get");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ path: PARAMS, bogus: true });
    expect(parsed?.success).toBe(false);
    const good = tool?.inputSchema.safeParse({ path: PARAMS });
    expect(good?.success).toBe(true);
  });

  test("callTool dispatches to the SDK through the handler", async () => {
    state.queue = [json(200, { name: "facebook" })];
    const server = createMcpServer(config());
    const tool = server.tools.find((entry) => entry.operationId === "IdentityProvider_Get");
    expect(tool).toBeDefined();
    const response = await server.callTool(tool?.name ?? "", { path: PARAMS });
    expect(response.status).toBe(200);
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.url).toContain("/identityProviders/facebook?");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("callTool rejects unknown tool names", async () => {
    const server = createMcpServer(config());
    let caught: unknown;
    try {
      await server.callTool("does_not_exist", {});
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("does_not_exist");
  });

  test("tools map query aliases onto Azure OData parameter names", async () => {
    state.queue = [json(200, { value: [] })];
    const client = createClient(config());
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "IdentityProvider_ListByService");
    expect(tool).toBeDefined();
    await tool?.handler({
      path: COLLECTION_PARAMS,
      query: { filter: "name eq 'facebook'", top: 2 },
    });
    const call = lastCall();
    expect(call.url).toContain("%24filter=name+eq+%27facebook%27");
    expect(call.url).toContain("%24top=2");
  });
});
