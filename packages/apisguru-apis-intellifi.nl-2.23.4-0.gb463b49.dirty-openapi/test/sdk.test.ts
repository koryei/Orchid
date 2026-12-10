import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BrainClient,
  SDK_ENDPOINTS,
  createClient,
  resolveServerUrl,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(77);
    expect(new Set(keys).size).toBe(77);
    expect(keys).toContain("GET /authinfo");
    expect(keys).toContain("POST /blobs/{id}/upload");
    expect(keys).toContain("DELETE /sets/spotlists/{id}/ids/{itemId}");
    expect(keys).toContain("PUT /spots/{id}/sets/{setId}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("resolves the templated OpenAPI server url", () => {
    expect(resolveServerUrl()).toBe("https://brain.intellifi.cloud/api");
    expect(resolveServerUrl(undefined, { customer: "acme", tld: "nl", protocol: "http" })).toBe(
      "http://acme.intellifi.nl/api"
    );
  });
});

describe("BrainClient", () => {
  test("getAuthinfo hits /authinfo with the API key header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ authenticated: true, auth_method: "static_api_key" })
    );
    const client = new BrainClient({ fetch, apiKey: "secret-key" });
    const info = await client.getAuthinfo();
    expect(info).toEqual({ authenticated: true, auth_method: "static_api_key" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://brain.intellifi.cloud/api/authinfo");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getItems forwards pagination and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [], count: 0 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getItems({ limit: 5, sort: "-move_count", is_present: true, label: "*foo*" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/items");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("-move_count");
    expect(url.searchParams.get("is_present")).toBe("true");
    expect(url.searchParams.get("label")).toBe("*foo*");
  });

  test("path parameters are encoded and substituted", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a/b" }));
    const client = new BrainClient({ fetch });
    await client.getItemById("a/b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/items/a%2Fb");
  });

  test("updateItem sends a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 200 }));
    const client = new BrainClient({ fetch });
    await client.updateItem("abc", { label: "Renamed" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"label":"Renamed"}');
  });

  test("deleteSpotList issues a DELETE against the template path", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 200 }));
    const client = new BrainClient({ fetch });
    await client.deleteSpotList("list-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/sets/spotlists/list-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "x" })
    );
    const client = new BrainClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAuthinfo()).resolves.toEqual({ id: "x" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new BrainClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new BrainClient({ fetch, maxRetries: 3 });
    await expect(client.getUsers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BrainClient({ fetch, maxRetries: 0 });
    await expect(client.getAuthinfo()).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies unchanged", async () => {
    const { fetch } = mockFetch(
      () => new Response("hello world", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new BrainClient({ fetch, maxRetries: 0 });
    await expect(client.getBlobById("1", "readme.txt")).resolves.toBe("hello world");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BrainClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAuthinfo({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new BrainClient({ baseUrl: "ftp://example.test" }).buildUrl("/items")).toThrow(
      "Unsupported protocol"
    );
    const client = new BrainClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("//evil.test/items")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("https://evil.test/items")).toThrow("SSRF blocked");
  });

  test("rejects CRLF injection in header values", async () => {
    const client = new BrainClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Evil": "a\r\nb" },
    });
    await expect(client.getAuthinfo()).rejects.toThrow("Invalid CRLF");
  });

  test("callOperation dispatches by operationId", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1" }));
    const client = new BrainClient({ fetch });
    await client.callOperation("getPresenceById", { path: { id: "1" } });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/presences/1");
    await expect(client.callOperation("nope")).rejects.toThrow("Unknown operationId: nope");
  });

  test("missing path parameters are rejected before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BrainClient({ fetch });
    await expect(client.call("GET", "/items/{id}")).rejects.toThrow("Missing path parameter: id");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(
      new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_items handler merges filters into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const tools = createMcpTools(new BrainClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_items");
    if (!tool) {
      throw new Error("get_items tool missing");
    }
    const result = await tool.handler({ limit: 2, filter: { type: "tag" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"results":[]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("type")).toBe("tag");
  });

  test("get_item validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new BrainClient({ fetch }));
    const invalid = await server.callTool("get_item", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_item", { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutation tools forward bodies and path ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 200 }));
    const server = createMcpServer(new BrainClient({ fetch }));
    const created = await server.callTool("add_location", { body: { label: "Zone A" } });
    expect(created.isError).toBeUndefined();
    const invalid = await server.callTool("update_spot_set", {
      id: "spot-1",
      setId: 7,
      body: { delete: true },
    });
    expect(invalid.isError).toBe(true);
    const updated = await server.callTool("update_spot_set", {
      id: "spot-1",
      setId: "7",
      body: { delete: true },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"label":"Zone A"}');
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/spots/spot-1/sets/7");
    expect(calls[1]?.body).toBe('{"delete":true}');
  });

  test("list id tools and upload tool execute real SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 200 }));
    const server = createMcpServer(new BrainClient({ fetch }));
    const ids = await server.callTool("get_item_list_ids", { id: "list-1" });
    expect(ids.isError).toBeUndefined();
    const upload = await server.callTool("upload_blob", {
      id: "blob-1",
      file: "binary-content",
      filename: "a.png",
      contentType: "image/png",
    });
    expect(upload.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/sets/itemlists/list-1/ids");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/blobs/blob-1/upload");
    expect(calls[1]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new BrainClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
