import { describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SVC = "svc-orchid";
const OPID = "opid1";
const BASE = `${DEFAULT_BASE_URL}/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/openidConnectProviders`;
const TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const SCOPE = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC };

describe("ApiManagementClient", () => {
  test("defaults to the Azure resource manager base URL and preview api-version", () => {
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");
    expect(DEFAULT_API_VERSION).toBe("2022-09-01-preview");
    const client = createClient();
    expect(client.buildUrl("/subscriptions/x", { $top: 5 })).toBe(
      `https://management.azure.com/subscriptions/x?api-version=2022-09-01-preview&%24top=5`
    );
  });

  test("get requests the provider path with the api-version query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "id1", name: OPID, properties: { displayName: "OIDC", clientId: "cid" } })
    );
    const client = new ApiManagementClient({ fetch, headers: { Authorization: "Bearer token" } });

    const res = await client.get({ ...SCOPE, opid: OPID });

    expect(res.properties?.displayName).toBe("OIDC");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/${OPID}?api-version=2022-09-01-preview`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer token");
  });

  test("listByService forwards OData paging parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "a" }, { name: "b" }], nextLink: "https://next", count: 2 })
    );
    const client = new ApiManagementClient({ fetch });

    const res = await client.listByService({ ...SCOPE, filter: "name eq 'a'", top: 1, skip: 2 });

    expect(res.value).toHaveLength(2);
    expect(res.nextLink).toBe("https://next");
    expect(res.count).toBe(2);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("$skip")).toBe("2");
  });

  test("createOrUpdate PUTs the body and optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: OPID, properties: { displayName: "OIDC" } }, 201)
    );
    const client = new ApiManagementClient({ fetch });

    const res = await client.createOrUpdate({
      ...SCOPE,
      opid: OPID,
      body: { properties: { displayName: "OIDC", clientId: "cid" } },
      ifMatch: "*",
    });

    expect(res.name).toBe(OPID);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("*");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).properties).toEqual({
      displayName: "OIDC",
      clientId: "cid",
    });
  });

  test("update PATCHes with a mandatory If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPID }));
    const client = new ApiManagementClient({ fetch });

    await client.update({ ...SCOPE, opid: OPID, body: { properties: {} }, ifMatch: "etag-1" });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("If-Match")).toBe("etag-1");
  });

  test("remove DELETEs and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiManagementClient({ fetch });

    await client.remove({ ...SCOPE, opid: OPID, ifMatch: "etag-1" });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/${OPID}?api-version=2022-09-01-preview`);
  });

  test("getEntityTag returns the ETag response header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: 'W/"abc"' } })
    );
    const client = new ApiManagementClient({ fetch });

    const tag = await client.getEntityTag({ ...SCOPE, opid: OPID });

    expect(tag.etag).toBe('W/"abc"');
    expect(tag.status).toBe(200);
    expect((calls[0] as RecordedCall).method).toBe("HEAD");
  });

  test("listSecrets POSTs to the listSecrets sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "s3cr3t" }));
    const client = new ApiManagementClient({ fetch });

    const res = await client.listSecrets({ ...SCOPE, opid: OPID });

    expect(res.clientSecret).toBe("s3cr3t");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/${OPID}/listSecrets?api-version=2022-09-01-preview`);
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ error: "throttled" }, 429, { "Retry-After": "0" });
      }
      return json({ name: OPID });
    });
    const client = new ApiManagementClient({ fetch, maxRetries: 2 });

    const res = await client.get({ ...SCOPE, opid: OPID });

    expect(res.name).toBe(OPID);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiManagementError with status and body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "BadRequest", message: "invalid" } }, 400)
    );
    const client = new ApiManagementClient({ fetch });

    let caught: unknown;
    try {
      await client.get({ ...SCOPE, opid: OPID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiManagementError);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).error).toBeDefined();
    expect(calls).toHaveLength(1);
  });

  test("retries a 503 up to maxRetries and then gives up", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 1 });

    await expect(client.get({ ...SCOPE, opid: OPID })).rejects.toBeInstanceOf(ApiManagementError);
    expect(calls).toHaveLength(2);
  });

  test("rejects path parameters containing traversal sequences", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch });

    await expect(client.get({ ...SCOPE, opid: "../secrets" })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch });

    await expect(
      client.get({
        ...SCOPE,
        opid: OPID,
        options: { headers: { "X-Test": "a\r\nInjected: 1" } },
      })
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(hanging);
    const client = new ApiManagementClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listSecrets({ ...SCOPE, opid: OPID })).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(7);
    expect(keys).toContain(`GET ${TEMPLATE}`);
    expect(keys).toContain(`HEAD ${TEMPLATE}/{opid}`);
    expect(keys).toContain(`POST ${TEMPLATE}/{opid}/listSecrets`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/")).toBe(true);
      expect(endpoint.operationId.startsWith("OpenIdConnectProvider_")).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const getTool = findTool("openIdConnectProvider_get");
    expect(getTool?.inputSchema.safeParse({}).success).toBe(false);
    expect(getTool?.inputSchema.safeParse({ ...SCOPE, opid: OPID }).success).toBe(true);
    expect(
      findTool("openIdConnectProvider_update")?.inputSchema.safeParse({ ...SCOPE, opid: OPID }).success
    ).toBe(false);
    expect(
      findTool("openIdConnectProvider_listByService")?.inputSchema.safeParse({ top: 1 }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "abc" }));
    const client = new ApiManagementClient({ fetch });

    const res = await callTool("openIdConnectProvider_listSecrets", { ...SCOPE, opid: OPID }, client);

    expect((res as JsonObject).clientSecret).toBe("abc");
    expect((calls[0] as RecordedCall).method).toBe("POST");
    expect((calls[0] as RecordedCall).url).toBe(
      `${BASE}/${OPID}/listSecrets?api-version=2022-09-01-preview`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch });

    await expect(callTool("openIdConnectProvider_get", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("delete handler resolves after a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ApiManagementClient({ fetch });

    const res = await callTool(
      "openIdConnectProvider_delete",
      { ...SCOPE, opid: OPID, ifMatch: "etag-1" },
      client
    );

    expect((res as JsonObject).ok).toBe(true);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
