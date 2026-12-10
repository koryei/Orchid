import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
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

const STORE = "11111111-1111-1111-1111-111111111111";
const OFFER = "marketplacetestthirdparty.md-test-third-party-2";

describe("SDK endpoint manifest", () => {
  test("covers all 9 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "PUT /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}"
    );
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.Marketplace/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Marketplace/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPrivateStores targets the tenant-scoped private store collection", async () => {
    const payload = { nextLink: "", value: [{ availability: "enabled", name: "MyFirstPrivateStore" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listPrivateStores();
    expect(result.value?.[0]?.name).toBe("MyFirstPrivateStore");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Marketplace/privateStores");
  });

  test("createOrUpdatePrivateStore PUTs the JSON body with a bearer token", async () => {
    const body = { availability: "disabled" as const, name: "MyNewFirstPrivateStore" };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, bearerToken: "token-value" });
    const result = await client.createOrUpdatePrivateStore(STORE, body);
    expect(result.availability).toBe("disabled");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/providers/Microsoft.Marketplace/privateStores/${STORE}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getPrivateStore and deletePrivateStore share the item path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ availability: "enabled", name: "MyFirstPrivateStore" }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const store = await client.getPrivateStore(STORE);
    expect(store.availability).toBe("enabled");
    await expect(client.deletePrivateStore(STORE)).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/providers/Microsoft.Marketplace/privateStores/${STORE}`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("offer helpers address the private store offer path", async () => {
    const offer = { id: OFFER, eTag: "\"9301\"", plans: [{ planId: "0001" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ value: [offer] });
      }
      if (call === 4) {
        return new Response(null, { status: 200 });
      }
      return json(offer);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.listPrivateStoreOffers(STORE);
    expect(list.value?.[0]?.id).toBe(OFFER);
    const fetched = await client.getPrivateStoreOffer(STORE, OFFER);
    expect(fetched.eTag).toBe("\"9301\"");
    const updated = await client.createOrUpdatePrivateStoreOffer(STORE, OFFER, { eTag: "\"9302\"" });
    expect(updated.plans?.[0]?.planId).toBe("0001");
    await client.deletePrivateStoreOffer(STORE, OFFER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Marketplace/privateStores/${STORE}/offers`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Marketplace/privateStores/${STORE}/offers/${OFFER}`
    );
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPrivateStores()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPrivateStore(STORE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listPrivateStores()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and path traversal parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Marketplace/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getPrivateStore("../../tenant")).toThrow("Unsafe path parameter");
    expect(() => client.getPrivateStore("bad\r\nid")).toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("private_store_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ availability: "enabled", name: "MyFirstPrivateStore" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_store_get");
    if (!tool) {
      throw new Error("private_store_get tool missing");
    }
    const result = await tool.handler({ privateStoreId: STORE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ availability: "enabled", name: "MyFirstPrivateStore" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/providers/Microsoft.Marketplace/privateStores/${STORE}`);
  });

  test("private_store_offer_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_store_offer_create_or_update", { privateStoreId: STORE });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("private_store_offer_create_or_update", {
      privateStoreId: STORE,
      offerId: OFFER,
      body: { eTag: "\"9301\"" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("private_store_delete handler succeeds with an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("private_store_delete", { privateStoreId: STORE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
