import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenidConnectProviderCollection,
  type OpenidConnectProviderContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS_TEMPLATE = `${SERVICE_TEMPLATE}/openidConnectProviders`;
const PROVIDER_TEMPLATE = `${PROVIDERS_TEMPLATE}/{opid}`;

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const PROVIDERS = `${SERVICE}/openidConnectProviders`;
const PROVIDER = `${PROVIDERS}/templateOpenIdConnect2`;

const SAMPLE_PROVIDER: OpenidConnectProviderContract = {
  id: PROVIDER,
  name: "templateOpenIdConnect2",
  type: "Microsoft.ApiManagement/service/openidconnectproviders",
  properties: {
    clientId: "oidprovidertemplate2",
    clientSecret: "oidsecretproviderTemplate2",
    description: "open id provider template2",
    displayName: "templateoidprovider2",
    metadataEndpoint: "https://oidprovider-template2.net",
  },
};

const SAMPLE_LIST: OpenidConnectProviderCollection = {
  nextLink: "",
  value: [SAMPLE_PROVIDER],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${PROVIDERS_TEMPLATE}`,
      `DELETE ${PROVIDER_TEMPLATE}`,
      `GET ${PROVIDER_TEMPLATE}`,
      `HEAD ${PROVIDER_TEMPLATE}`,
      `PATCH ${PROVIDER_TEMPLATE}`,
      `PUT ${PROVIDER_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "OpenIdConnectProvider_ListByService",
      "OpenIdConnectProvider_Delete",
      "OpenIdConnectProvider_Get",
      "OpenIdConnectProvider_GetEntityTag",
      "OpenIdConnectProvider_Update",
      "OpenIdConnectProvider_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("openIdConnectProviderListByService sends OData query and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.openIdConnectProviderListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'templateOpenIdConnect2'",
      top: 10,
      skip: 0,
    });
    expect(page).toEqual(SAMPLE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PROVIDERS);
    expect(url.searchParams.get("$filter")).toBe("name eq 'templateOpenIdConnect2'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("openIdConnectProviderGet encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROVIDER));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const provider = await client.openIdConnectProviderGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      opid: "templateOpenIdConnect2",
    });
    expect(provider).toEqual(SAMPLE_PROVIDER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/openidConnectProviders/templateOpenIdConnect2")).toBe(true);
  });

  test("openIdConnectProviderGetEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "AAAAAAAABBB=" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const tag = await client.openIdConnectProviderGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "templateOpenIdConnect2",
    });
    expect(tag).toEqual({ etag: "AAAAAAAABBB=" });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("openIdConnectProviderCreateOrUpdate sends the body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROVIDER));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.openIdConnectProviderCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "templateOpenIdConnect2",
      ifMatch: "*",
      body: { properties: { clientId: "cid", displayName: "dn", metadataEndpoint: "https://md" } },
    });
    expect(created).toEqual(SAMPLE_PROVIDER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { clientId: "cid", displayName: "dn", metadataEndpoint: "https://md" },
    });
  });

  test("update and delete accept empty success bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.openIdConnectProviderUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "p1",
      ifMatch: "etag-1",
      body: { properties: { description: "renamed" } },
    });
    await client.openIdConnectProviderDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "p1",
      ifMatch: "etag-1",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_LIST)
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const page = await client.openIdConnectProviderListByService({
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(page).toEqual(SAMPLE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .openIdConnectProviderGet({ resourceGroupName: "rg1", serviceName: "svc", opid: "p1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.openIdConnectProviderListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.openIdConnectProviderGet({ resourceGroupName: "rg1", serviceName: "svc", opid: "p1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/openidConnectProviders")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_LIST));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.openIdConnectProviderListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolvePath keeps unknown placeholders and rejects empty values", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(client.resolvePath(PROVIDER_TEMPLATE, { opid: "p1" })).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/p1"
    );
    expect(() => client.resolvePath(PROVIDER_TEMPLATE, { opid: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("honours a caller AbortSignal", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        const onAbort = (): void => {
          reject(new Error("Aborted by caller"));
        };
        if (signal?.aborted === true) {
          onAbort();
          return;
        }
        signal?.addEventListener("abort", onAbort, { once: true });
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.openIdConnectProviderListByService(
      { resourceGroupName: "rg1", serviceName: "svc" },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow("Aborted by caller");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${PROVIDERS_TEMPLATE}`,
      `PUT ${PROVIDER_TEMPLATE}`,
      `GET ${PROVIDER_TEMPLATE}`,
      `HEAD ${PROVIDER_TEMPLATE}`,
      `PATCH ${PROVIDER_TEMPLATE}`,
      `DELETE ${PROVIDER_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("openid_connect_provider_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "openid_connect_provider_list_by_service");
    if (!tool) {
      throw new Error("openid_connect_provider_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_LIST);
  });

  test("openid_connect_provider_get handler runs through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROVIDER));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("openid_connect_provider_get", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      opid: "templateOpenIdConnect2",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PROVIDER);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PROVIDER);
  });

  test("write tool handlers reach the SDK for create, update and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(SAMPLE_PROVIDER, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const created = await server.callTool("openid_connect_provider_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "p1",
      body: {
        properties: {
          clientId: "cid",
          displayName: "dn",
          metadataEndpoint: "https://md",
        },
      },
    });
    const updated = await server.callTool("openid_connect_provider_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "p1",
      ifMatch: "etag-1",
      body: { properties: { displayName: "renamed" } },
    });
    const removed = await server.callTool("openid_connect_provider_delete", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "p1",
      ifMatch: "etag-1",
    });
    expect(created.isError).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
    expect(removed.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("openid_connect_provider_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("opid");
    const failure = await server.callTool("openid_connect_provider_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      opid: "p1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
