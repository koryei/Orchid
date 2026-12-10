import { describe, expect, test } from "bun:test";
import { ApiError, ClarifyClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/hal+json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/bundles",
      "POST /v1/bundles",
      "DELETE /v1/bundles/{bundle_id}",
      "GET /v1/bundles/{bundle_id}",
      "PUT /v1/bundles/{bundle_id}",
      "GET /v1/bundles/{bundle_id}/insights",
      "POST /v1/bundles/{bundle_id}/insights",
      "GET /v1/bundles/{bundle_id}/insights/{insight_id}",
      "DELETE /v1/bundles/{bundle_id}/metadata",
      "GET /v1/bundles/{bundle_id}/metadata",
      "PUT /v1/bundles/{bundle_id}/metadata",
      "DELETE /v1/bundles/{bundle_id}/tracks",
      "GET /v1/bundles/{bundle_id}/tracks",
      "POST /v1/bundles/{bundle_id}/tracks",
      "PUT /v1/bundles/{bundle_id}/tracks",
      "DELETE /v1/bundles/{bundle_id}/tracks/{track_id}",
      "GET /v1/bundles/{bundle_id}/tracks/{track_id}",
      "PUT /v1/bundles/{bundle_id}/tracks/{track_id}",
      "GET /v1/reports/scores",
      "GET /v1/reports/trends",
      "GET /v1/search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(21);
  });
});

describe("ClarifyClient", () => {
  test("listBundles sends limit, embed and iterator query params", async () => {
    const payload = { _links: { items: [] }, _embedded: { items: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ClarifyClient({ fetch });
    const result = await client.listBundles({ limit: 5, embed: "items,tracks", iterator: "next-token" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.clarify.io");
    expect(url.pathname).toBe("/v1/bundles");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("embed")).toBe("items,tracks");
    expect(url.searchParams.get("iterator")).toBe("next-token");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createBundle posts urlencoded form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ bundle_id: "b1" }));
    const client = createClient({ fetch });
    await client.createBundle({
      name: "interview",
      mediaUrl: "https://cdn.example.test/a.mp3",
      audioChannel: "left",
      audioLanguage: "en-US",
      startTime: 2.5,
      partsPending: true,
      label: "caller",
      metadata: '{"topic":"sales"}',
      notifyUrl: "https://hooks.example.test/notify",
      externalId: "ext-1",
    });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("name")).toBe("interview");
    expect(form.get("media_url")).toBe("https://cdn.example.test/a.mp3");
    expect(form.get("audio_channel")).toBe("left");
    expect(form.get("audio_language")).toBe("en-US");
    expect(form.get("start_time")).toBe("2.5");
    expect(form.get("parts_pending")).toBe("true");
    expect(form.get("label")).toBe("caller");
    expect(form.get("metadata")).toBe('{"topic":"sales"}');
    expect(form.get("notify_url")).toBe("https://hooks.example.test/notify");
    expect(form.get("external_id")).toBe("ext-1");
  });

  test("getBundle interpolates the path parameter and honours embed", async () => {
    const { fetch, calls } = mockFetch(() => json({ bundle_id: "abc 123" }));
    const client = new ClarifyClient({ fetch });
    await client.getBundle("abc 123", { embed: "tracks" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/bundles/abc%20123");
    expect(url.searchParams.get("embed")).toBe("tracks");
  });

  test("updateBundle and deleteBundle use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const client = new ClarifyClient({ fetch });
    await client.updateBundle("b1", { name: "renamed", version: 2 });
    await client.deleteBundle("b1");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("name")).toBe("renamed");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("version")).toBe("2");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/bundles/b1");
  });

  test("insight endpoints hit the right nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ insight: "spoken_words" }));
    const client = new ClarifyClient({ fetch });
    await client.getBundleInsights("b1");
    await client.requestBundleInsight("b1", { insight: "transcript_r9" });
    await client.getBundleInsight("b1", "i9");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/bundles/b1/insights");
    expect(new URLSearchParams(calls[1]?.body ?? "").get("insight")).toBe("transcript_r9");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1/bundles/b1/insights/i9");
  });

  test("metadata endpoints round-trip the data field", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadata: {} }));
    const client = new ClarifyClient({ fetch });
    await client.getBundleMetadata("b1");
    await client.updateBundleMetadata("b1", { data: "{}", version: 1 });
    await client.deleteBundleMetadata("b1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URLSearchParams(calls[1]?.body ?? "").get("data")).toBe("{}");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1/bundles/b1/metadata");
  });

  test("track endpoints forward media and completion flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ track_id: "t1" }));
    const client = new ClarifyClient({ fetch });
    await client.getBundleTracks("b1");
    await client.addBundleTrack("b1", { mediaUrl: "https://cdn.example.test/b.mp3", track: 2 });
    await client.updateBundleTracks("b1", { partsComplete: true });
    await client.getBundleTrack("b1", "t1");
    await client.addTrackMedia("b1", "t1", { mediaUrl: "https://cdn.example.test/c.mp3" });
    await client.deleteBundleTrack("b1", "t1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "PUT", "GET", "PUT", "DELETE"]);
    expect(new URLSearchParams(calls[1]?.body ?? "").get("track")).toBe("2");
    expect(new URLSearchParams(calls[2]?.body ?? "").get("parts_complete")).toBe("true");
    expect(new URL(calls[4]?.url ?? "").pathname).toBe("/v1/bundles/b1/tracks/t1");
    expect(new URLSearchParams(calls[4]?.body ?? "").get("media_url")).toBe(
      "https://cdn.example.test/c.mp3"
    );
  });

  test("report and search endpoints forward query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ periods: [] }));
    const client = new ClarifyClient({ fetch });
    await client.scoresReport({
      interval: "month",
      scoreField: "insights.spoken_words.listener_score",
      groupField: "user_id",
      filter: 'category=="music"',
      language: "en-US",
    });
    await client.trendsReport({ interval: "week", content: "tracks,spoken_words" });
    await client.search({ query: "open voice", queryFields: "insights.spoken_words", limit: 20 });
    const scores = new URL(calls[0]?.url ?? "");
    expect(scores.pathname).toBe("/v1/reports/scores");
    expect(scores.searchParams.get("score_field")).toBe("insights.spoken_words.listener_score");
    expect(scores.searchParams.get("group_field")).toBe("user_id");
    const trends = new URL(calls[1]?.url ?? "");
    expect(trends.searchParams.get("interval")).toBe("week");
    expect(trends.searchParams.get("content")).toBe("tracks,spoken_words");
    const search = new URL(calls[2]?.url ?? "");
    expect(search.pathname).toBe("/v1/search");
    expect(search.searchParams.get("query")).toBe("open voice");
    expect(search.searchParams.get("query_fields")).toBe("insights.spoken_words");
    expect(search.searchParams.get("limit")).toBe("20");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {} }));
    const client = new ClarifyClient({ fetch });
    await client.listBundles({ limit: undefined, embed: "", iterator: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new ClarifyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBundles()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new ClarifyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBundle("b1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new ClarifyClient({ fetch, maxRetries: 3 });
    await expect(client.getBundle("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("returns undefined for empty successful bodies such as 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ClarifyClient({ fetch });
    await expect(client.deleteBundle("b1")).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ClarifyClient({ fetch, maxRetries: 0 });
    await expect(client.listBundles()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ClarifyClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBundles({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new ClarifyClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/bundles")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new ClarifyClient();
    expect(() => client.getBundle("../../etc/passwd")).toThrow("traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ClarifyClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listBundles()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_bundles handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ _links: {} }));
    const tools = createMcpTools(new ClarifyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_bundles");
    if (!tool) {
      throw new Error("list_bundles tool missing");
    }
    const result = await tool.handler({ limit: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"_links":{}}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("3");
  });

  test("create_bundle handler validates input and forwards the media URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ bundle_id: "b1" }));
    const server = createMcpServer(new ClarifyClient({ fetch }));
    const invalid = await server.callTool("create_bundle", { mediaUrl: "not-a-url" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_bundle", {
      mediaUrl: "https://cdn.example.test/a.mp3",
      name: "demo",
    });
    expect(ok.isError).toBeUndefined();
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("media_url")).toBe("https://cdn.example.test/a.mp3");
    expect(form.get("name")).toBe("demo");
  });

  test("add_track_media handler interpolates both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ track_id: "t1" }));
    const server = createMcpServer(new ClarifyClient({ fetch }));
    const result = await server.callTool("add_track_media", {
      bundleId: "b1",
      trackId: "t1",
      mediaUrl: "https://cdn.example.test/part2.mp3",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/bundles/b1/tracks/t1");
  });

  test("search_bundles handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new ClarifyClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_bundles", { query: "jazz" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("scores_report handler requires the mandatory query fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ periods: [] }));
    const server = createMcpServer(new ClarifyClient({ fetch }));
    const missing = await server.callTool("scores_report", { interval: "month" });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("scores_report", {
      interval: "day",
      scoreField: "insights.spoken_words.word_count",
      groupField: "team_id",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("interval")).toBe("day");
    expect(url.searchParams.get("group_field")).toBe("team_id");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ClarifyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
