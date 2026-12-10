import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenidConnectProviderContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "orchid-rg";
const SERVICE_NAME = "orchid-apim";
const OPID = "templateOpenIdConnect2";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS_TEMPLATE = `${SERVICE_TEMPLATE}/openidConnectProviders`;
const PROVIDER_TEMPLATE = `${PROVIDERS_TEMPLATE}/{opid}`;
const SECRETS_TEMPLATE = `${PROVIDER_TEMPLATE}/listSecrets`;

const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
const PROVIDER_PATH = `${SERVICE_PATH}/openidConnectProviders/${OPID}`;
const SECRETS_PATH = `${PROVIDER_PATH}/listSecrets`;

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;
const PROVIDER_PARAMS = { ...SERVICE_PARAMS, opid: OPID } as const;

const PROVIDER: OpenidConnectProviderContract = {
  id: PROVIDER_PATH,
  name: OPID,
  type: "Microsoft.ApiManagement/service/openidconnectproviders",
  properties: {
    clientId: "oidprovidertemplate2",
    clientSecret: "oidsecretproviderTemplate2",
    description: "open id provider template2",
    displayName: "templateoidprovider2",
    metadataEndpoint: "https://oidprovider-template2.net",
  },
};

const PROVIDER_COLLECTION = { nextLink: "", value: [PROVIDER] };
const SECRETS = { clientSecret: "oidsecretproviderTemplate2" };

const EXPECTED_ENDPOINTS = [
  `GET ${PROVIDERS_TEMPLATE}`,
  `HEAD ${PROVIDER_TEMPLATE}`,
  `GET ${PROVIDER_TEMPLATE}`,
  `PUT ${PROVIDER_TEMPLATE}`,
  `PATCH ${PROVIDER_TEMPLATE}`,
  `DELETE ${PROVIDER_TEMPLATE}`,
  `POST ${SECRETS_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("openIdConnectProviderListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.openIdConnectProviderListByService(SERVICE_PARAMS, {
      top: 10,
      skip: 5,
      filter: "name eq 'a'",
    });
    expect(result).toEqual(PROVIDER_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/openidConnectProviders`);
    expect(call?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("openIdConnectProviderGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.openIdConnectProviderGet({ ...PROVIDER_PARAMS, opid: "template two" });
    expect(result).toEqual(PROVIDER);
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/openidConnectProviders/template%20two`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("openIdConnectProviderCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    const client = new OrchidClient({ fetch });
    const created = await client.openIdConnectProviderCreateOrUpdate(PROVIDER_PARAMS, PROVIDER, "*");
    expect(created).toEqual(PROVIDER);
    await client.openIdConnectProviderCreateOrUpdate(PROVIDER_PARAMS, PROVIDER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PROVIDER);
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("openIdConnectProviderUpdate PATCHes the update contract and openIdConnectProviderGetEntityTag sends HEAD", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? new Response(null, { status: 200 }) : json(PROVIDER)
    );
    const client = new OrchidClient({ fetch });
    const update = { properties: { displayName: "renamed" } };
    await client.openIdConnectProviderUpdate(PROVIDER_PARAMS, update, "*");
    await expect(client.openIdConnectProviderGetEntityTag(PROVIDER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(update);
    expect(calls[1]?.method).toBe("HEAD");
    expect(calls[1]?.url.pathname).toBe(PROVIDER_PATH);
  });

  test("openIdConnectProviderDelete requires If-Match and returns undefined on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.openIdConnectProviderDelete(PROVIDER_PARAMS, "*")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("openIdConnectProviderListSecrets POSTs to listSecrets and returns the secret", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const client = new OrchidClient({ fetch });
    await expect(client.openIdConnectProviderListSecrets(PROVIDER_PARAMS)).resolves.toEqual(SECRETS);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(SECRETS_PATH);
    expect(calls[0]?.body).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PROVIDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.openIdConnectProviderGet(PROVIDER_PARAMS)).resolves.toEqual(PROVIDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.openIdConnectProviderGet(PROVIDER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.openIdConnectProviderGet(PROVIDER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.openIdConnectProviderGet(PROVIDER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(PROVIDERS_TEMPLATE, SERVICE_PARAMS)).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl(PROVIDER_TEMPLATE, SERVICE_PARAMS)).toThrow("Missing required path parameter");
    expect(() => httpClient.buildUrl(PROVIDER_TEMPLATE, { ...SERVICE_PARAMS, opid: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpClient.buildUrl(PROVIDER_TEMPLATE, { ...SERVICE_PARAMS, opid: "a\\b" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(PROVIDER));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.openIdConnectProviderGet(PROVIDER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.openIdConnectProviderGet(PROVIDER_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("open_id_connect_provider_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PROVIDER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_id_connect_provider_list_by_service");
    if (!tool) {
      throw new Error("open_id_connect_provider_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROVIDER_COLLECTION));
  });

  test("open_id_connect_provider_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("open_id_connect_provider_get", {
      ...PROVIDER_PARAMS,
      serviceName: "1invalid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("open_id_connect_provider_get", PROVIDER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("open_id_connect_provider_create_or_update forwards the body and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("open_id_connect_provider_create_or_update", {
      ...PROVIDER_PARAMS,
      ifMatch: "*",
      body: PROVIDER,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PROVIDER);
  });

  test("open_id_connect_provider_list_secrets returns the secret payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("open_id_connect_provider_list_secrets", PROVIDER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SECRETS));
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(SECRETS_PATH);
  });

  test("delete, entity tag and update handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PROVIDER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("open_id_connect_provider_delete", { ...PROVIDER_PARAMS, ifMatch: "*" });
    await server.callTool("open_id_connect_provider_get_entity_tag", PROVIDER_PARAMS);
    await server.callTool("open_id_connect_provider_update", {
      ...PROVIDER_PARAMS,
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "HEAD", "PATCH"]);
    expect(calls.every((call) => call.url.pathname === PROVIDER_PATH)).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
