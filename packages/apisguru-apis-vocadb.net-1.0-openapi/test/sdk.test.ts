import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
    expect(SDK_ENDPOINTS.length).toBe(OPERATIONS.length);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/albums/{id}/tracks");
    expect(keys).toContain("DELETE /api/users/current/followedTags/{tagId}");
    expect(keys).toContain("POST /api/tags");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("endpoint methods substitute path parameters and forward query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, name: "Electric Angel", discType: "Album" }));
    const client = createClient({ fetch });
    const result = await client.getAlbum({
      path: { id: 42 },
      query: { fields: "Artists", lang: "English" },
    });
    expect(result).toEqual({ id: 42, name: "Electric Angel", discType: "Album" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vocadb.net");
    expect(url.pathname).toBe("/api/albums/42");
    expect(url.searchParams.get("fields")).toBe("Artists");
    expect(url.searchParams.get("lang")).toBe("English");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are percent-encoded and repeated query keys are supported", async () => {
    const { fetch, calls } = mockFetch(() => json(["Romaji"]));
    const client = new OrchidClient({ fetch });
    await client.request("GET", "/api/tags/byName/{name}", {
      path: { name: "../admin?x=1" },
      query: { "tagId[]": [1, 2] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/tags/byName/..%2Fadmin%3Fx%3D1");
    expect(url.searchParams.getAll("tagId[]")).toEqual(["1", "2"]);
  });

  test("POST operations serialize the JSON body and set Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, message: "nice" }));
    const client = createClient({ fetch });
    const created = await client.createAlbumComment({ path: { id: 3 }, body: { message: "nice" } });
    expect(created).toEqual({ id: 7, message: "nice" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"message":"nice"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/albums/3/comments");
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/api/songs")).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/api/venues").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON, missing path parameters and cross-origin bases", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/api/tags")).rejects.toThrow("Malformed JSON response");
    expect(() => client.buildUrl("/api/albums/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/tags")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("requires path parameters for templated endpoints", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getAlbum");
    if (!tool) {
      throw new Error("getAlbum tool missing");
    }
    expect(tool.inputSchema.safeParse({ path: { id: 1 } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { wrong: 1 } }).success).toBe(false);
  });

  test("handlers execute the SDK call and report failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: 5, name: "Miku" }) : json({ message: "bad" }, 401)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const artistTool = tools.find((entry) => entry.operationId === "getArtist");
    if (!artistTool) {
      throw new Error("getArtist tool missing");
    }
    const ok = await artistTool.handler({ path: { id: 5 } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"id":5,"name":"Miku"}');

    const failure = await artistTool.handler({ path: { id: 5 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/artists/5");
  });

  test("unknown tools and invalid input return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const invalid = await server.callTool("get_album", { path: {} });
    expect(invalid.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
