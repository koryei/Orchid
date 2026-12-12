import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("transport edge cases", () => {
  test("a network failure is retried before the request succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getAvailableMarkets()).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  test("a declared Content-Length above the limit is rejected", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response("{}", { status: 200, headers: { "Content-Type": "application/json", "Content-Length": "9000" } });
    const client = new OrchidClient({ fetch: fetchImpl, maxResponseBytes: 128, maxRetries: 0 });
    await expect(client.getAvailableMarkets()).rejects.toThrow("Response body exceeds");
  });

  test("a non-JSON body on a success response is rejected as malformed", async () => {
    const fetchImpl: FetchLike = async () => new Response("plain text", { status: 200 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAvailableMarkets()).rejects.toThrow("Malformed JSON response");
  });

  test("array and numeric query values are serialised", () => {
    const url = new OrchidClient().buildUrl("/search", { type: ["album", "artist"], limit: 10, market: false });
    expect(url.searchParams.get("type")).toBe("album,artist");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("market")).toBe("false");
    expect(url.searchParams.has("offset")).toBe(false);
  });

  test("a null query value is dropped instead of being sent", () => {
    const url = new OrchidClient().buildUrl("/me/albums", { limit: null, offset: undefined, market: "SE" });
    expect(url.search).toBe("?market=SE");
  });
});

describe("MCP schema bounds", () => {
  test("query keys, arrays and long strings are bounded", () => {
    const tools = createMcpTools(createClient());
    const tool = tools.find((entry) => entry.name === "get_an_album");
    if (!tool) {
      throw new Error("get_an_album tool missing");
    }
    expect(tool.inputSchema.safeParse({ id: "x", query: { ["k".repeat(300)]: "v" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "x", query: { ids: Array.from({ length: 101 }, () => "a") } }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ id: "x", query: { q: "y".repeat(5_000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "x".repeat(300) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "x", query: { limit: 5 } }).success).toBe(true);
  });

  test("body values must be finite numbers and bounded strings", () => {
    const tool = createMcpTools(createClient()).find((entry) => entry.name === "create_playlist");
    if (!tool) {
      throw new Error("create_playlist tool missing");
    }
    expect(tool.inputSchema.safeParse({ user_id: "u", body: { volume: Number.NaN } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ user_id: "u", body: { name: "x".repeat(1_100_000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ user_id: "u", body: { name: "mix", public: true } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ user_id: "u" }).success).toBe(true);
  });

  test("GET tools reject a body while write tools accept one", () => {
    const tools = createMcpTools(createClient());
    const get = tools.find((entry) => entry.name === "get_an_album");
    const put = tools.find((entry) => entry.name === "change_playlist_details");
    expect(get?.inputSchema.safeParse({ id: "x", body: {} }).success).toBe(false);
    expect(put?.inputSchema.safeParse({ playlist_id: "p", body: { name: "n" } }).success).toBe(true);
  });

  test("a POST tool dispatches path, query and body through the SDK", async () => {
    let seen: { url: string; method: string; body: string | null } | null = null;
    const fetchImpl: FetchLike = async (input, init) => {
      seen = {
        url: String(input),
        method: init?.method ?? "GET",
        body: typeof init?.body === "string" ? init.body : null,
      };
      return json({ id: "new-playlist" });
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("create_playlist", {
      user_id: "user-1",
      query: { limit: 2 },
      body: { name: "Road trip" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"new-playlist"}');
    const recorded = seen as { url: string; method: string; body: string | null } | null;
    expect(recorded?.method).toBe("POST");
    const url = new URL(recorded?.url ?? "");
    expect(url.pathname).toBe("/v1/users/user-1/playlists");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(recorded?.body).toBe('{"name":"Road trip"}');
  });
});
