import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { BASE_URL, ENTITY, ENTITY_PATH, PROVIDER, PROVIDER_LIST, TEMPLATES } from "./fixtures";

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
      `PATCH ${TEMPLATES.entity}`,
      `PUT ${TEMPLATES.entity}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("identityProviderList hits the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, accessToken: "key-123" });
    const result = await client.identityProviderList();
    expect(result).toEqual(PROVIDER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe(BASE_URL);
    expect(calls[0]?.url.pathname).toBe("/identityProviders");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("key-123");
  });

  test("identityProviderGet interpolates and encodes path parameters and surfaces ETag", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: `${BASE_URL}/` });
    const result = await client.identityProviderGet(ENTITY);
    expect(result.data).toEqual(PROVIDER);
    expect(result.etag).toBe('"abc"');
    expect(calls[0]?.url.pathname).toBe(ENTITY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("identityProviderCreateOrUpdate sends a JSON PUT body without If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 201));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const body = { properties: { clientId: "id", clientSecret: "secret", type: "facebook" } } as const;
    const result = await client.identityProviderCreateOrUpdate({ ...ENTITY, body });
    expect(result.properties?.clientId).toBe(PROVIDER.properties?.clientId);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("identityProviderUpdate sends a PATCH body with If-Match and delete returns void", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const body = { clientId: "next-id" } as const;
    await expect(client.identityProviderUpdate({ ...ENTITY, ifMatch: '"e1"', body })).resolves.toBeUndefined();
    await expect(client.identityProviderDelete({ ...ENTITY, ifMatch: '"e1"' })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe('"e1"');
    expect(calls[1]?.headers.get("If-Match")).toBe('"e1"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      baseUrl: BASE_URL,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.identityProviderList();
    await client.identityProviderList();
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PROVIDER)
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.identityProviderGet(ENTITY)).resolves.toMatchObject({ data: PROVIDER });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.identityProviderList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 3 });
    await expect(client.identityProviderGet(ENTITY)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.identityProviderList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing baseUrl, CRLF injection and non-http URLs", async () => {
    const client = new OrchidClient({ baseUrl: BASE_URL });
    expect(() => client.buildUrl(TEMPLATES.entity, { identityProviderName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.entity, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient().buildUrl(TEMPLATES.collection)).toThrow("Missing baseUrl");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.collection)).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(PROVIDER_LIST));
    const injected = new OrchidClient({ fetch, baseUrl: BASE_URL, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(injected.identityProviderList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts and supports a custom api-version", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.identityProviderList({ signal: controller.signal })).rejects.toThrow("aborted");

    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    const versioned = createClient({ fetch, baseUrl: BASE_URL });
    await versioned.identityProviderList({ apiVersion: "2019-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.collection}`,
      `GET ${TEMPLATES.entity}`,
      `PUT ${TEMPLATES.entity}`,
      `PATCH ${TEMPLATES.entity}`,
      `DELETE ${TEMPLATES.entity}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("identity_provider_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const tool = tools.find((entry) => entry.name === "identity_provider_list");
    if (!tool) {
      throw new Error("identity_provider_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROVIDER_LIST));
    expect(calls[0]?.url.pathname).toBe("/identityProviders");
  });

  test("identity_provider_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const invalid = await server.callTool("identity_provider_get", { identityProviderName: "unknown" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("identity_provider_get", ENTITY);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return json(PROVIDER);
    });
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const upserted = await server.callTool("identity_provider_create_or_update", {
      ...ENTITY,
      body: { properties: { clientId: "id", clientSecret: "secret", type: "aadB2C" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").properties.clientId).toBe(
      PROVIDER.properties?.clientId
    );
    const updated = await server.callTool("identity_provider_update", {
      ...ENTITY,
      ifMatch: '"etag-1"',
      body: { clientId: "next" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("identity_provider_delete", { ...ENTITY, ifMatch: '"etag-1"' });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PROVIDER_LIST)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("apimidentityprovider");
    expect(server.version).toBe("0.0.1");
  });
});
