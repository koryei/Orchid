import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  COLLECTION_PATH,
  ENTITY,
  ENTITY_PATH,
  PROVIDER,
  PROVIDER_LIST,
  SERVICE,
  SUB_ID,
  TEMPLATES,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.collection}`,
      `DELETE ${TEMPLATES.entity}`,
      `GET ${TEMPLATES.entity}`,
      `HEAD ${TEMPLATES.entity}`,
      `PATCH ${TEMPLATES.entity}`,
      `PUT ${TEMPLATES.entity}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("identityProviderListByService hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.identityProviderListByService(SERVICE);
    expect(result).toEqual(PROVIDER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(COLLECTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("identityProviderGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.identityProviderGet(ENTITY);
    expect(result).toEqual(PROVIDER);
    expect(calls[0]?.url.pathname).toBe(ENTITY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("identityProviderGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.identityProviderGetEntityTag(ENTITY);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("identityProviderCreateOrUpdate sends a JSON PUT body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { clientId: "id", clientSecret: "secret", type: "facebook" } } as const;
    const result = await client.identityProviderCreateOrUpdate({ ...ENTITY, ifMatch: "*", body });
    expect(result.id).toBe(PROVIDER.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("identityProviderUpdate sends a PATCH body and identityProviderDelete returns void", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const body = { properties: { clientId: "next-id" } } as const;
    await expect(client.identityProviderUpdate({ ...ENTITY, ifMatch: '"e1"', body })).resolves.toBeUndefined();
    await expect(client.identityProviderDelete({ ...ENTITY, ifMatch: '"e1"' })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe('"e1"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.identityProviderListByService(SERVICE);
    await client.identityProviderListByService(SERVICE);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROVIDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.identityProviderGet(ENTITY)).resolves.toEqual(PROVIDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.identityProviderListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.identityProviderGet(ENTITY)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.identityProviderListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, CRLF injection and non-http base URLs", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.entity, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.entity, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.collection)).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(PROVIDER_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(injected.identityProviderListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts and supports a custom api-version", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.identityProviderListByService(SERVICE, { signal: controller.signal })
    ).rejects.toThrow("aborted");

    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    const versioned = createClient({ fetch });
    await versioned.identityProviderListByService(SERVICE, { apiVersion: "2019-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.url.pathname.startsWith(`/subscriptions/${SUB_ID}/`)).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.collection}`,
      `DELETE ${TEMPLATES.entity}`,
      `GET ${TEMPLATES.entity}`,
      `HEAD ${TEMPLATES.entity}`,
      `PATCH ${TEMPLATES.entity}`,
      `PUT ${TEMPLATES.entity}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("identity_provider_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_provider_list_by_service");
    if (!tool) {
      throw new Error("identity_provider_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROVIDER_LIST));
    expect(calls[0]?.url.pathname).toBe(COLLECTION_PATH);
  });

  test("identity_provider_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_provider_get", { ...ENTITY, identityProviderName: "unknown" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("identity_provider_get", ENTITY);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, get_entity_tag, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      return json(PROVIDER);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("identity_provider_create_or_update", {
      ...ENTITY,
      ifMatch: "*",
      body: { properties: { clientId: "id", clientSecret: "secret", type: "aadB2C" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("aadB2C");
    const entityTag = await server.callTool("identity_provider_get_entity_tag", ENTITY);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const updated = await server.callTool("identity_provider_update", {
      ...ENTITY,
      ifMatch: '"etag-1"',
      body: { properties: { clientId: "next" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("identity_provider_delete", { ...ENTITY, ifMatch: '"etag-1"' });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PROVIDER_LIST)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("apimidentityprovider");
  });
});
