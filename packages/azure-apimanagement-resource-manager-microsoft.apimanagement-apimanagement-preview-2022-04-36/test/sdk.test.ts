import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const OPID = "oidc-1";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders`,
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("OpenIdConnectProvider_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByService builds the ARM URL with api-version and paging params", async () => {
    const collection = { value: [{ name: OPID, properties: { displayName: "OIDC" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ ...SCOPE, fetch, accessToken: "token" });
    const result = await client.listByService({ filter: "name eq 'x'", top: 10, skip: 5 });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/openidConnectProviders"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEntityTag performs HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = createClient({ ...SCOPE, fetch });
    const etag = await client.getEntityTag(OPID);
    expect(etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/openidConnectProviders/${OPID}`)).toBe(true);
  });

  test("get reads a single provider entity", async () => {
    const entity = { name: OPID, properties: { clientId: "cid" } };
    const { fetch, calls } = mockFetch(() => json(entity));
    const client = new OrchidClient({ ...SCOPE, fetch });
    const result = await client.get(OPID);
    expect(result).toEqual(entity);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body with If-Match when provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPID }, 201));
    const client = new OrchidClient({ ...SCOPE, fetch });
    const body = { properties: { displayName: "OIDC", metadataEndpoint: "https://idp.test/meta" } };
    await client.createOrUpdate(OPID, body, "\"etag-1\"");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("update sends PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPID }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    await client.update(OPID, { properties: { description: "updated" } }, "\"etag-2\"");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-2\"");
  });

  test("delete resolves on 204 without parsing a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    await expect(client.delete(OPID, "\"etag-3\"")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-3\"");
  });

  test("listSecrets posts to the listSecrets action", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "shh" }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    const secret = await client.listSecrets(OPID);
    expect(secret).toEqual({ clientSecret: "shh" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/openidConnectProviders/${OPID}/listSecrets`)).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ ...SCOPE, fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByService()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ ...SCOPE, fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(OPID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ ...SCOPE, fetch, maxRetries: 3 });
    await expect(client.listSecrets(OPID)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ ...SCOPE, fetch, maxRetries: 0 });
    await expect(client.get(OPID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ ...SCOPE, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(OPID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unresolved path parameters", () => {
    const client = new OrchidClient({ ...SCOPE, baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x", {})).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ ...SCOPE });
    expect(() => ok.buildUrl("/x/{missing}", {})).toThrow("Unresolved path parameter");
    expect(() => ok.buildUrl("/x/{p}", { p: "" })).toThrow("Missing path parameter");
  });

  test("encodes path parameters to prevent traversal", () => {
    const client = new OrchidClient({ ...SCOPE });
    const url = client.buildUrl("/x/{p}", { p: "../../etc" });
    expect(url.pathname).toBe("/x/..%2F..%2Fetc");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ ...SCOPE, fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.get(OPID)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("entity schemas reject path traversal in opid", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "OpenIdConnectProvider_Get");
    if (!getTool) {
      throw new Error("get tool missing");
    }
    expect(getTool.inputSchema.safeParse({ opid: "../../secret" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ opid: OPID }).success).toBe(true);
  });

  test("get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: OPID, properties: { clientId: "cid" } }));
    const tools = createMcpTools(new OrchidClient({ ...SCOPE, fetch }));
    const tool = tools.find((entry) => entry.name === "openid_connect_provider_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({ opid: OPID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: OPID,
      properties: { clientId: "cid" },
    });
  });

  test("list handler forwards paging params to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const result = await server.callTool("openid_connect_provider_list_by_service", { top: 5 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("listSecrets handler returns the secret payload", async () => {
    const { fetch } = mockFetch(() => json({ clientSecret: "shh" }));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const result = await server.callTool("openid_connect_provider_list_secrets", { opid: OPID });
    expect(result.content[0]?.text).toBe("{\"clientSecret\":\"shh\"}");
  });

  test("write handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const invalid = await server.callTool("openid_connect_provider_update", { opid: OPID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("openid_connect_provider_update", {
      opid: OPID,
      body: { properties: { displayName: "x" } },
      ifMatch: "\"e\"",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const removeFailure = await server.callTool("openid_connect_provider_delete", {
      opid: OPID,
      ifMatch: "\"e\"",
    });
    expect(removeFailure.isError).toBe(true);
  });

  test("delete handler returns a null payload on success", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const result = await server.callTool("openid_connect_provider_delete", { opid: OPID, ifMatch: "\"e\"" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("create handler sends the body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPID }, 200));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const result = await server.callTool("openid_connect_provider_create_or_update", {
      opid: OPID,
      body: { properties: { displayName: "OIDC" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "OIDC" } });
  });

  test("getEntityTag handler returns the ETag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"tag\"" } }));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const result = await server.callTool("openid_connect_provider_get_entity_tag", { opid: OPID });
    expect(result.content[0]?.text).toBe("\"tag\"");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
    expect(server.version).toBe("2022-04-01-preview");
  });
});
