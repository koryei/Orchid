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
    calls.push({
      url: url.toString(),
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

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const ITEM_PATH = `${LIST_PATH}/{opid}`;
const SECRETS_PATH = `${ITEM_PATH}/listSecrets`;

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };
const providerId = { ...scope, opid: "provider-1" };

const provider = {
  id: `/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/openidConnectProviders/provider-1`,
  name: "provider-1",
  type: "Microsoft.ApiManagement/service/openidConnectProviders",
  properties: {
    displayName: "Contoso",
    clientId: "client-id",
    metadataEndpoint: "https://login.example.test/.well-known/openid-configuration",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${LIST_PATH}`,
      `HEAD ${ITEM_PATH}`,
      `GET ${ITEM_PATH}`,
      `PUT ${ITEM_PATH}`,
      `PATCH ${ITEM_PATH}`,
      `DELETE ${ITEM_PATH}`,
      `POST ${SECRETS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists providers with api-version, OData paging and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [provider], nextLink: "https://management.azure.com/next" })
    );
    const client = createClient({ fetch, accessToken: "token-1" });
    const page = await client.listOpenIdConnectProviders({
      ...scope,
      filter: "name eq 'provider-1'",
      top: 10,
      skip: 5,
    });

    expect(page.value).toHaveLength(1);
    expect(page.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/openidConnectProviders"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'provider-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get entity tag issues a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const etag = await client.getOpenIdConnectProviderEntityTag({
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      opid: "provider-1",
    });
    expect(etag).toBe('"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/openidConnectProviders/provider-1"
    );
  });

  test("creates or updates a provider with PUT, If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(provider));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateOpenIdConnectProvider(
      { ...providerId, ifMatch: '"etag-0"' },
      { properties: { displayName: "Contoso", clientId: "client-id" } }
    );

    expect(result.name).toBe("provider-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-0"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Contoso", clientId: "client-id" },
    });
  });

  test("updates a provider with PATCH and requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(provider));
    const client = new OrchidClient({ fetch });
    await client.updateOpenIdConnectProvider(
      { ...providerId, ifMatch: '"etag-1"' },
      { properties: { displayName: "Renamed" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("deletes a provider and accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteOpenIdConnectProvider({ ...providerId, ifMatch: '"etag-1"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("reads provider secrets with POST listSecrets", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "s3cret" }));
    const client = new OrchidClient({ fetch });
    const secrets = await client.listOpenIdConnectProviderSecrets(providerId);
    expect(secrets.clientSecret).toBe("s3cret");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/openidConnectProviders/provider-1/listSecrets")).toBe(
      true
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(provider)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getOpenIdConnectProvider(providerId);
    expect(result.name).toBe("provider-1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOpenIdConnectProvider(providerId).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOpenIdConnectProvider(providerId)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOpenIdConnectProvider(providerId)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => client.buildUrl("/subscriptions/sub-1", {})).toThrow("Unsupported protocol");
  });

  test("encodes path parameters to block traversal", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/providers/{opid}", { opid: "../../etc/passwd" });
    expect(url.pathname).toBe("/providers/..%2F..%2Fetc%2Fpasswd");
  });

  test("forwards caller aborts to the fetch signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOpenIdConnectProvider(providerId, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${LIST_PATH}`,
      `HEAD ${ITEM_PATH}`,
      `GET ${ITEM_PATH}`,
      `PUT ${ITEM_PATH}`,
      `PATCH ${ITEM_PATH}`,
      `DELETE ${ITEM_PATH}`,
      `POST ${SECRETS_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json(provider));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "openid_connect_provider_get");
    if (!tool) {
      throw new Error("openid_connect_provider_get tool missing");
    }
    const result = await tool.handler(providerId);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(provider);
  });

  test("delete handler performs the DELETE and reports the removed id", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("openid_connect_provider_delete", {
      ...providerId,
      ifMatch: '"etag-1"',
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, opid: "provider-1" });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listSecrets handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("openid_connect_provider_list_secrets", {
      resourceGroupName: "",
      serviceName: "svc-1",
      opid: "provider-1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("openid_connect_provider_list_secrets", providerId);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update handler rejects a missing If-Match before calling the service", async () => {
    const { fetch, calls } = mockFetch(() => json(provider));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("openid_connect_provider_update", {
      ...providerId,
      properties: { displayName: "Renamed" },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("listTools and unknown tool calls behave predictably", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(7);
    expect(server.name.length > 0).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
