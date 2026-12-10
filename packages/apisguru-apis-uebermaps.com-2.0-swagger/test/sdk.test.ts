import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  UebermapsClient,
  createClient,
  fillPath,
  type FetchLike,
  type MapWithRelation,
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
    expect(SDK_ENDPOINTS).toHaveLength(56);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(56);
    expect(keys).toContain("PATCH /account");
    expect(keys).toContain("GET /maps/{id}/collaborators/");
    expect(keys).toContain("POST /spots/{id}/respots");
    expect(keys).toContain("GET /users/{user_id}/maps");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes placeholders and rejects missing ones", () => {
    expect(fillPath("/maps/{id}/spots/{id}", { id: 42 })).toBe("/maps/42/spots/42");
    expect(fillPath("/users/{user_id}/maps", { user_id: 7 })).toBe("/users/7/maps");
    expect(fillPath("/maps/{id}/collaborators/{user_id}", { id: 1, user_id: 2 })).toBe(
      "/maps/1/collaborators/2"
    );
    expect(() => fillPath("/attachments/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("UebermapsClient", () => {
  test("getMap builds the path and sends the auth token header", async () => {
    const payload: MapWithRelation = {
      id: 5,
      title: "Berlin",
      relation: { access_group: "admin" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new UebermapsClient({ fetch, authToken: "secret-token" });
    await expect(client.getMap(5)).resolves.toEqual(payload);
    expect(calls[0]?.url).toBe("https://uebermaps.com/api/v2/maps/5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token token=secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("signIn wraps credentials in [user] and returns the profile", async () => {
    const profile = { id: 1, screen_name: "billhicks", auth_token: "6g8as82h3kj23h2" };
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = createClient({ fetch });
    await expect(client.signIn({ email: "a@b.com", password: "s3cret" })).resolves.toEqual(profile);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://uebermaps.com/api/v2/authentication");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ user: { email: "a@b.com", password: "s3cret" } })
    );
  });

  test("listMapSpots forwards the order query parameter", async () => {
    const spots = [{ id: 1, title: "Kiosk" }];
    const { fetch, calls } = mockFetch(() => json(spots));
    const client = new UebermapsClient({ fetch });
    await expect(client.listMapSpots(9, { order: "title_asc" })).resolves.toEqual(spots);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/maps/9/spots");
    expect(url.searchParams.get("order")).toBe("title_asc");
  });

  test("respotSpot sends the bare map id as JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 3, map_id: 12 }));
    const client = new UebermapsClient({ fetch });
    await client.respotSpot(4, 12);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://uebermaps.com/api/v2/spots/4/respots");
    expect(calls[0]?.body).toBe("12");
  });

  test("searchMaps and listSubscriptions forward all filters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new UebermapsClient({ fetch });
    await client.searchMaps({ q: "cafe", d: 500, lat: 53.55, lon: 9.99 });
    const mapUrl = new URL(calls[0]?.url ?? "");
    expect(mapUrl.pathname).toBe("/api/v2/maps/search");
    expect(mapUrl.searchParams.get("q")).toBe("cafe");
    expect(mapUrl.searchParams.get("d")).toBe("500");
    expect(mapUrl.searchParams.get("lat")).toBe("53.55");
    expect(mapUrl.searchParams.get("lon")).toBe("9.99");
    await client.listSubscriptions({ user_id: 3, map_id: 4 });
    const subUrl = new URL(calls[1]?.url ?? "");
    expect(subUrl.pathname).toBe("/api/v2/subscriptions");
    expect(subUrl.searchParams.get("user_id")).toBe("3");
    expect(subUrl.searchParams.get("map_id")).toBe("4");
  });

  test("updateMap wraps attributes in [map] and patches the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 2, visibility: "private" }));
    const client = new UebermapsClient({ fetch });
    await client.updateMap(2, { title: "Mine", visibility: "private" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ map: { title: "Mine", visibility: "private" } }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 1 })
    );
    const client = new UebermapsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUser(1)).resolves.toEqual({ id: 1 });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new UebermapsClient({ fetch, maxRetries: 3 });
    const error = await client.deleteMap(9).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, unsafe base URLs and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new UebermapsClient({ fetch, maxRetries: 0 });
    await expect(client.listMyMaps()).rejects.toThrow("Malformed JSON response");
    expect(() => new UebermapsClient({ baseUrl: "ftp://example.test" }).buildUrl("/maps")).toThrow(
      "Unsupported protocol"
    );
    const injected = new UebermapsClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.listMyMaps()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        queueMicrotask(() => controller.abort());
      });
    const client = new UebermapsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.request("GET", "/maps", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(56);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(56);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every endpoint is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(56);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("respotSpot");
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("listMapCollaborators");
  });

  test("get_map handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, title: "Hamburg" }));
    const tools = createMcpTools(new UebermapsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_map");
    if (!tool) {
      throw new Error("get_map tool missing");
    }
    const result = await tool.handler({ id: 7 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":7,"title":"Hamburg"}');
    expect(calls[0]?.url).toBe("https://uebermaps.com/api/v2/maps/7");
  });

  test("create_map_spot validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new UebermapsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_map_spot", { id: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_map_spot", { id: 1, spot: { title: "X" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new UebermapsClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(56);
    expect(server.name).toBe("apisguru-apis-uebermaps.com-2.0-swagger");
    expect(server.version).toBe("2.0.0");
  });
});
