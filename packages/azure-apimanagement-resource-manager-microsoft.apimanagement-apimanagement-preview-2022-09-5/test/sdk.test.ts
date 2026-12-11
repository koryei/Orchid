import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CLIENT_SECRET,
  IDENTITY_PROVIDER,
  IDENTITY_PROVIDER_LIST,
  IDENTITY_PROVIDER_PARAMS,
  IDENTITY_PROVIDER_PATH,
  IDENTITY_PROVIDER_TEMPLATE,
  IDENTITY_PROVIDERS_PATH,
  IDENTITY_PROVIDERS_TEMPLATE,
  SERVICE_PARAMS,
} from "./fixtures";

interface Recorded {
  url: URL;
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

const EXPECTED_ENDPOINTS = [
  `GET ${IDENTITY_PROVIDERS_TEMPLATE}`,
  `HEAD ${IDENTITY_PROVIDER_TEMPLATE}`,
  `GET ${IDENTITY_PROVIDER_TEMPLATE}`,
  `PUT ${IDENTITY_PROVIDER_TEMPLATE}`,
  `PATCH ${IDENTITY_PROVIDER_TEMPLATE}`,
  `DELETE ${IDENTITY_PROVIDER_TEMPLATE}`,
  `POST ${IDENTITY_PROVIDER_TEMPLATE}/listSecrets`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("identityProviderListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.identityProviderListByService(SERVICE_PARAMS, {
      top: 10,
      skip: 5,
      filter: "name eq 'aad'",
    });
    expect(result).toEqual(IDENTITY_PROVIDER_LIST);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(IDENTITY_PROVIDERS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'aad'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("identityProviderGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.identityProviderGet({
      ...IDENTITY_PROVIDER_PARAMS,
      identityProviderName: "aad b2c",
    });
    expect(result).toEqual(IDENTITY_PROVIDER);
    expect(calls[0]?.url.pathname).toBe(`${IDENTITY_PROVIDERS_PATH}/aad%20b2c`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("identityProviderGetEntityTag issues a HEAD request without a body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-1" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.identityProviderGetEntityTag(IDENTITY_PROVIDER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.url.pathname).toBe(IDENTITY_PROVIDER_PATH);
  });

  test("identityProviderCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER, 201));
    const client = new OrchidClient({ fetch });
    await client.identityProviderCreateOrUpdate(IDENTITY_PROVIDER_PARAMS, IDENTITY_PROVIDER, "*");
    await client.identityProviderCreateOrUpdate(IDENTITY_PROVIDER_PARAMS, IDENTITY_PROVIDER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(IDENTITY_PROVIDER);
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("identityProviderUpdate PATCHes and identityProviderDelete DELETEs with If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(IDENTITY_PROVIDER) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.identityProviderUpdate(
      IDENTITY_PROVIDER_PARAMS,
      { clientId: "new-client" },
      "etag-2"
    );
    expect(updated).toEqual(IDENTITY_PROVIDER);
    await expect(
      client.identityProviderDelete(IDENTITY_PROVIDER_PARAMS, "etag-3")
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-3");
    expect(calls[1]?.url.pathname).toBe(IDENTITY_PROVIDER_PATH);
  });

  test("identityProviderListSecrets POSTs to the listSecrets path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLIENT_SECRET));
    const client = new OrchidClient({ fetch });
    const result = await client.identityProviderListSecrets(IDENTITY_PROVIDER_PARAMS);
    expect(result).toEqual(CLIENT_SECRET);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${IDENTITY_PROVIDER_PATH}/listSecrets`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(IDENTITY_PROVIDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.identityProviderGet(IDENTITY_PROVIDER_PARAMS)).resolves.toEqual(
      IDENTITY_PROVIDER
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(
      () => json({ code: "ServiceUnavailable", message: "down" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .identityProviderGet(IDENTITY_PROVIDER_PARAMS)
      .catch((err: unknown) => err);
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
    await expect(
      client.identityProviderDelete(IDENTITY_PROVIDER_PARAMS, "*")
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.identityProviderGet(IDENTITY_PROVIDER_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      ftpClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a" })
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(IDENTITY_PROVIDER));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.identityProviderGet(IDENTITY_PROVIDER_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.identityProviderGet(IDENTITY_PROVIDER_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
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

  test("identity_provider_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(IDENTITY_PROVIDER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_provider_list_by_service");
    if (!tool) {
      throw new Error("identity_provider_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(IDENTITY_PROVIDER_LIST));
  });

  test("identity_provider_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_provider_get", {
      ...IDENTITY_PROVIDER_PARAMS,
      serviceName: "1invalid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("identity_provider_get", IDENTITY_PROVIDER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("identity_provider_update forwards the body and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_PROVIDER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("identity_provider_update", {
      ...IDENTITY_PROVIDER_PARAMS,
      ifMatch: "*",
      body: { clientId: "patched-client" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "patched-client" });
  });

  test("identity_provider_list_secrets returns the client secret payload", async () => {
    const { fetch, calls } = mockFetch(() => json(CLIENT_SECRET));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("identity_provider_list_secrets", IDENTITY_PROVIDER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLIENT_SECRET));
    expect(calls[0]?.url.pathname).toBe(`${IDENTITY_PROVIDER_PATH}/listSecrets`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
