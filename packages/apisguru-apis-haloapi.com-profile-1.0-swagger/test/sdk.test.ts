import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ProfileClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

const APPEARANCE = {
  Gamertag: "Master Chief",
  LastModifiedUtc: { ISO8601Date: "2017-07-14T00:00:00Z" },
  FirstModifiedUtc: { ISO8601Date: "2016-01-02T00:00:00Z" },
  ServiceTag: "117",
  Company: { Id: "d1f2c3b4-0000-4000-8000-000000000001", Name: "UNSC" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /h5/profiles/{player}/appearance",
      "GET /h5/profiles/{player}/emblem",
      "GET /h5/profiles/{player}/spartan",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ProfileClient", () => {
  test("getPlayerAppearance decodes the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json(APPEARANCE));
    const client = new ProfileClient({ fetch });
    const appearance = await client.getPlayerAppearance({ player: "Master Chief" });
    expect(appearance).toEqual(APPEARANCE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://www.haloapi.com/profile/h5/profiles/Master%20Chief/appearance"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards the subscription key as header and query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(APPEARANCE));
    const client = createClient({ fetch, subscriptionKey: "header-key" });
    await client.getPlayerAppearance({ player: "spartan", subscriptionKeyQuery: "query-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("subscription-key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("header-key");
  });

  test("getPlayerEmblem requests the size query and returns the redirect response", async () => {
    const { fetch, calls } = mockFetch(() => redirect("https://image.halocdn.com/emblem.png"));
    const client = new ProfileClient({ fetch });
    const response = await client.getPlayerEmblem({ player: "Master Chief", size: 512 });
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://image.halocdn.com/emblem.png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/profile/h5/profiles/Master%20Chief/emblem");
    expect(url.searchParams.get("size")).toBe("512");
    expect(calls[0]?.headers.get("Accept")).toBe("image/*");
  });

  test("getPlayerSpartan forwards size and crop and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => redirect("https://image.halocdn.com/spartan.png"));
    const client = new ProfileClient({ fetch, baseUrl: "https://example.test/api/" });
    const response = await client.getPlayerSpartan({
      player: "Master Chief",
      size: 190,
      crop: "portrait",
    });
    expect(response.headers.get("Location")).toBe("https://image.halocdn.com/spartan.png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/h5/profiles/Master%20Chief/spartan");
    expect(url.searchParams.get("size")).toBe("190");
    expect(url.searchParams.get("crop")).toBe("portrait");
  });

  test("omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => redirect("https://image.halocdn.com/x.png"));
    const client = new ProfileClient({ fetch });
    await client.getPlayerSpartan({ player: "player" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(APPEARANCE)
    );
    const client = new ProfileClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPlayerAppearance({ player: "player" })).resolves.toEqual(APPEARANCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new ProfileClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPlayerAppearance({ player: "player" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new ProfileClient({ fetch, maxRetries: 3 });
    await expect(client.getPlayerEmblem({ player: "ghost" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProfileClient({ fetch, maxRetries: 0 });
    await expect(client.getPlayerAppearance({ player: "player" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ProfileClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getPlayerAppearance({ player: "player" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new ProfileClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/h5/profiles/player/appearance")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(APPEARANCE));
    const client = new ProfileClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getPlayerAppearance({ player: "player" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects path traversal in the player segment", async () => {
    const { fetch, calls } = mockFetch(() => json(APPEARANCE));
    const client = new ProfileClient({ fetch });
    expect(() => client.appearancePath("../admin")).toThrow("Unsafe path parameter");
    await expect(client.getPlayerAppearance({ player: ".." })).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /h5/profiles/{player}/appearance",
      "GET /h5/profiles/{player}/emblem",
      "GET /h5/profiles/{player}/spartan",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_player_appearance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(APPEARANCE));
    const tools = createMcpTools(new ProfileClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_player_appearance");
    if (!tool) {
      throw new Error("get_player_appearance tool missing");
    }
    const result = await tool.handler({ player: "Master Chief" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(APPEARANCE);
  });

  test("get_player_spartan_image validates input and returns the redirect location", async () => {
    const { fetch, calls } = mockFetch(() => redirect("https://image.halocdn.com/spartan.png"));
    const server = createMcpServer(new ProfileClient({ fetch }));
    const invalidSize = await server.callTool("get_player_spartan_image", { player: "p", size: 100 });
    expect(invalidSize.isError).toBe(true);
    const invalidCrop = await server.callTool("get_player_spartan_image", { player: "p", crop: "bust" });
    expect(invalidCrop.isError).toBe(true);
    const ok = await server.callTool("get_player_spartan_image", {
      player: "Master Chief",
      size: 128,
      crop: "full",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("https://image.halocdn.com/spartan.png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("size")).toBe("128");
    expect(url.searchParams.get("crop")).toBe("full");
  });

  test("get_player_emblem_image reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new ProfileClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_player_emblem_image", { player: "Master Chief" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new ProfileClient({ fetch: mockFetch(() => json(APPEARANCE)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
