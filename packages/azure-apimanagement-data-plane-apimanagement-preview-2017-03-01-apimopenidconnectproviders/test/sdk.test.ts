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

const BASE = "https://contoso.management.azure-api.net";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /openidConnectProviders",
      "GET /openidConnectProviders/{opid}",
      "PUT /openidConnectProviders/{opid}",
      "PATCH /openidConnectProviders/{opid}",
      "DELETE /openidConnectProviders/{opid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("OpenIdConnectProvider_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOpenIdConnectProviders forwards OData query params and auth header", async () => {
    const collection = { value: [{ id: "p1", name: "contoso" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, baseUrl: BASE, apiKey: "secret-key" });
    const result = await client.listOpenIdConnectProviders({ filter: "name eq 'contoso'", top: 10, skip: 5 });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/openidConnectProviders");
    expect(url.searchParams.get("$filter")).toBe("name eq 'contoso'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("secret-key");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("getOpenIdConnectProvider interpolates and encodes the opid path parameter", async () => {
    const provider = { id: "p1", name: "contoso", metadataEndpoint: "https://m", clientId: "c" };
    const { fetch, calls } = mockFetch(() => json(provider));
    const client = createClient({ fetch, baseUrl: BASE });
    const result = await client.getOpenIdConnectProvider("provider 1");
    expect(result).toEqual(provider);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/openidConnectProviders/provider%201");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("createOrUpdateOpenIdConnectProvider sends a JSON PUT body", async () => {
    const body = { name: "contoso", metadataEndpoint: "https://meta", clientId: "abc" };
    const { fetch, calls } = mockFetch(() => json({ id: "p1", ...body }, 201));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.createOrUpdateOpenIdConnectProvider("p1", body);
    expect(result.id).toBe("p1");
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("updateOpenIdConnectProvider sends If-Match and tolerates a 204 empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await expect(
      client.updateOpenIdConnectProvider("p1", { description: "updated" }, { ifMatch: "etag-1" })
    ).resolves.toBeUndefined();
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ description: "updated" });
  });

  test("deleteOpenIdConnectProvider defaults If-Match to * and returns void", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await client.deleteOpenIdConnectProvider("p1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOpenIdConnectProviders()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOpenIdConnectProvider("p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 3 });
    await expect(client.listOpenIdConnectProviders()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 0 });
    await expect(client.getOpenIdConnectProvider("p1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE, maxRetries: 0 });
    await expect(client.listOpenIdConnectProviders({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF via unsupported protocols and unsafe path identifiers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/openidConnectProviders")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: BASE });
    expect(() => safe.getOpenIdConnectProvider("../tenant")).toThrow("Invalid OpenID Connect Provider identifier");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and returns JSON text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "p1" }], count: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "openid_connect_provider_list");
    if (!tool) throw new Error("list tool missing");
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ id: "p1" }], count: 1 });
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const invalid = await server.callTool("openid_connect_provider_get", { opid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("openid_connect_provider_get", { opid: "p1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete handler acknowledges success and unknown tools error out", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const ok = await server.callTool("openid_connect_provider_delete", { opid: "p1", ifMatch: "etag" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"status\":\"ok\"}");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
