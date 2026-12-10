import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ETAG,
  PROVIDER,
  PROVIDER_ITEM_TEMPLATE,
  PROVIDER_PARAMS,
  PROVIDER_PATH,
  PROVIDERS,
  PROVIDERS_TEMPLATE,
  SECRET,
  SECRETS_TEMPLATE,
  SERVICE_NAME,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SUB_ID,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const PROVIDERS_PATH = `${SERVICE_PATH}/identityProviders`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${PROVIDERS_TEMPLATE}`,
      `HEAD ${PROVIDER_ITEM_TEMPLATE}`,
      `GET ${PROVIDER_ITEM_TEMPLATE}`,
      `PUT ${PROVIDER_ITEM_TEMPLATE}`,
      `PATCH ${PROVIDER_ITEM_TEMPLATE}`,
      `DELETE ${PROVIDER_ITEM_TEMPLATE}`,
      `POST ${SECRETS_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("identityProviderListByService hits the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDERS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.identityProviderListByService(SERVICE_PARAMS);
    expect(result).toEqual(PROVIDERS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PROVIDERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("identityProviderGet reads one provider and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.identityProviderGet(PROVIDER_PARAMS);
    expect(result.clientId).toBe("client-id-1");
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("identityProviderGetEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: ETAG } }));
    const client = new OrchidClient({ fetch });
    await expect(client.identityProviderGetEntityTag(PROVIDER_PARAMS)).resolves.toBe(ETAG);
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
  });

  test("identityProviderCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 201));
    const client = new OrchidClient({ fetch });
    await client.identityProviderCreateOrUpdate({
      ...PROVIDER_PARAMS,
      ifMatch: ETAG,
      body: { clientId: "client-id-1", clientSecret: "client-secret-1", type: "aad" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      clientId: "client-id-1",
      clientSecret: "client-secret-1",
      type: "aad",
    });
  });

  test("identityProviderCreateOrUpdate omits If-Match when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 200));
    const client = new OrchidClient({ fetch });
    await client.identityProviderCreateOrUpdate({ ...PROVIDER_PARAMS, body: { clientId: "client-id-1" } });
    expect(calls[0]?.headers.has("If-Match")).toBe(false);
  });

  test("identityProviderUpdate sends PATCH with the required If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    const client = new OrchidClient({ fetch });
    await client.identityProviderUpdate({ ...PROVIDER_PARAMS, ifMatch: ETAG, body: { clientId: "next-id" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "next-id" });
  });

  test("identityProviderDelete resolves undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.identityProviderDelete({ ...PROVIDER_PARAMS, ifMatch: ETAG })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
  });

  test("identityProviderListSecrets posts to the listSecrets sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = new OrchidClient({ fetch });
    await expect(client.identityProviderListSecrets(PROVIDER_PARAMS)).resolves.toEqual(SECRET);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${PROVIDER_PATH}/listSecrets`);
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDERS));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.identityProviderListByService({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/identityProviders`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROVIDERS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.identityProviderListByService(SERVICE_PARAMS)).resolves.toEqual(PROVIDERS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.identityProviderGet(PROVIDER_PARAMS).catch((err: unknown) => err);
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
    await expect(client.identityProviderGet(PROVIDER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.identityProviderListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(PROVIDER));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    await expect(client.identityProviderGet(PROVIDER_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.identityProviderGet(PROVIDER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${PROVIDERS_TEMPLATE}`,
      `HEAD ${PROVIDER_ITEM_TEMPLATE}`,
      `GET ${PROVIDER_ITEM_TEMPLATE}`,
      `PUT ${PROVIDER_ITEM_TEMPLATE}`,
      `PATCH ${PROVIDER_ITEM_TEMPLATE}`,
      `DELETE ${PROVIDER_ITEM_TEMPLATE}`,
      `POST ${SECRETS_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("identity_provider_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PROVIDERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_provider_list_by_service");
    if (!tool) {
      throw new Error("identity_provider_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROVIDERS));
  });

  test("identity_provider_get_entity_tag returns the ETag text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: ETAG } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_provider_get_entity_tag");
    if (!tool) {
      throw new Error("identity_provider_get_entity_tag tool missing");
    }
    const result = await tool.handler(PROVIDER_PARAMS);
    expect(result.content[0]?.text).toBe(ETAG);
  });

  test("identity_provider_create_or_update validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_provider_create_or_update", {
      ...PROVIDER_PARAMS,
      clientId: "",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("identity_provider_create_or_update", {
      ...PROVIDER_PARAMS,
      clientId: "client-id-1",
      clientSecret: "s3cret",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("identity_provider_update requires If-Match and forwards it", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("identity_provider_update", PROVIDER_PARAMS);
    expect(missing.isError).toBe(true);
    const updated = await server.callTool("identity_provider_update", { ...PROVIDER_PARAMS, ifMatch: ETAG });
    expect(updated.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
  });

  test("identity_provider_list_secrets surfaces HTTP errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("identity_provider_list_secrets", PROVIDER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
