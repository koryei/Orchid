import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  IDENTITY_PROVIDER,
  IDENTITY_PROVIDER_LIST,
  PROVIDER_NAME,
  PROVIDER_PATH,
  PROVIDER_TEMPLATE,
  PROVIDERS_TEMPLATE,
  RESOURCE_GROUP,
  SECRETS_TEMPLATE,
  SERVICE_NAME,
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const PROVIDER_PARAMS = { ...SERVICE_PARAMS, identityProviderName: PROVIDER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${PROVIDERS_TEMPLATE}`,
      `HEAD ${PROVIDER_TEMPLATE}`,
      `GET ${PROVIDER_TEMPLATE}`,
      `PUT ${PROVIDER_TEMPLATE}`,
      `PATCH ${PROVIDER_TEMPLATE}`,
      `DELETE ${PROVIDER_TEMPLATE}`,
      `POST ${SECRETS_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("identityProviderListByService hits the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.identityProviderListByService(SERVICE_PARAMS);
    expect(result).toEqual(IDENTITY_PROVIDER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/identityProviders`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("identityProviderGet reads a single provider and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.identityProviderGet(PROVIDER_PARAMS);
    expect(result.properties?.type).toBe("aad");
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("identityProviderGetEntityTag sends HEAD and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc123"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.identityProviderGetEntityTag(PROVIDER_PARAMS);
    expect(result.etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(PROVIDER_PATH);
  });

  test("identityProviderCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { type: "aad" as const, clientId: "cid" } };
    const result = await client.identityProviderCreateOrUpdate({
      ...PROVIDER_PARAMS,
      body,
      ifMatch: '"etag-1"',
    });
    expect(result.name).toBe("aad");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("identityProviderUpdate patches the provider and identityProviderDelete accepts 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(IDENTITY_PROVIDER) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.identityProviderUpdate({
      ...PROVIDER_PARAMS,
      body: { properties: { clientId: "new-client" } },
      ifMatch: '"etag-2"',
    });
    expect(updated.name).toBe("aad");
    await expect(
      client.identityProviderDelete({ ...PROVIDER_PARAMS, ifMatch: '"etag-3"' })
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe('"etag-3"');
  });

  test("identityProviderListSecrets posts to the listSecrets sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "super-secret" }));
    const client = new OrchidClient({ fetch });
    const result = await client.identityProviderListSecrets(PROVIDER_PARAMS);
    expect(result.clientSecret).toBe("super-secret");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${PROVIDER_PATH}/listSecrets`);
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.identityProviderGet({ ...PROVIDER_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/identityProviders/${PROVIDER_NAME}`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(IDENTITY_PROVIDER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.identityProviderListByService(SERVICE_PARAMS)).resolves.toEqual(IDENTITY_PROVIDER_LIST);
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

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in headers", async () => {
    const { fetch } = mockFetch(() => json(IDENTITY_PROVIDER_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.identityProviderListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.identityProviderListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${PROVIDERS_TEMPLATE}`,
      `HEAD ${PROVIDER_TEMPLATE}`,
      `GET ${PROVIDER_TEMPLATE}`,
      `PUT ${PROVIDER_TEMPLATE}`,
      `PATCH ${PROVIDER_TEMPLATE}`,
      `DELETE ${PROVIDER_TEMPLATE}`,
      `POST ${SECRETS_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("identity_provider_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(IDENTITY_PROVIDER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_provider_get");
    if (!tool) {
      throw new Error("identity_provider_get tool missing");
    }
    const result = await tool.handler(PROVIDER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(IDENTITY_PROVIDER));
  });

  test("identity_provider_delete handler requires If-Match and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_provider_delete", PROVIDER_PARAMS);
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("identity_provider_delete", {
      ...PROVIDER_PARAMS,
      ifMatch: '"etag-9"',
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ deleted: true }));
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-9"');
  });

  test("identity_provider_list_secrets validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_provider_list_secrets", {
      ...PROVIDER_PARAMS,
      identityProviderName: "not a valid name!",
    });
    expect(invalid.isError).toBe(true);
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
