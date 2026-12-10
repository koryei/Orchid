import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TvmazeClient,
  createClient,
  type MarkedEpisode,
  type Tag,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const MARKED: MarkedEpisode = { episode_id: 42, marked_at: 1700000000, type: 0 };

const TAG: Tag = { id: 7, name: "favourite" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function headerRecord(headers: HeadersInit | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  new Headers(headers).forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(42);
    expect(MCP_TOOLS.length).toBe(42);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(sdkKeys.size).toBe(42);
    expect(mcpKeys.size).toBe(42);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("createTag")?.path).toBe("/user/tags");
    expect(findTool("getShowVote")?.method).toBe("GET");
    expect(findTool("doesNotExist")).toBeUndefined();
  });
});

describe("TvmazeClient", () => {
  test("lists marked episodes filtered by show", async () => {
    const mock = makeFetch([jsonResponse([MARKED])]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.listUserEpisodes({ show_id: 82 });

    expect(result[0]?.episode_id).toBe(42);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.tvmaze.com");
    expect(url.pathname).toBe("/v1/user/episodes");
    expect(url.searchParams.get("show_id")).toBe("82");
  });

  test("creates a tag with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(TAG, 201)]);
    const client = createClient({ fetch: mock.fetch });

    const created = await client.createTag({ name: "favourite" });

    expect(created.id).toBe(7);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ name: "favourite" });
  });

  test("interpolates numeric path parameters and sends the basic auth header", async () => {
    const mock = makeFetch([jsonResponse(MARKED)]);
    const client = new TvmazeClient({ fetch: mock.fetch, username: "orchid", apiKey: "secret" });

    await client.putScrobbleEpisode(42, { type: 1 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/scrobble/episodes/42");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers.authorization).toBe(`Basic ${btoa("orchid:secret")}`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ type: 1 });
  });

  test("posts a bulk episode scrobble array", async () => {
    const mock = makeFetch([jsonResponse([{ code: 200, message: "ok" }])]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.postScrobbleEpisodes([
      { episode_id: 1, marked_at: 0, type: 0 },
      { episode_id: 2, type: 2 },
    ]);

    expect(result[0]?.code).toBe(200);
    const body: unknown = JSON.parse(mock.calls[0]?.body ?? "[]");
    expect(body).toEqual([
      { episode_id: 1, marked_at: 0, type: 0 },
      { episode_id: 2, type: 2 },
    ]);
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([TAG]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const tags = await client.listTags();

    expect(tags).toEqual([TAG]);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getFollowedShow(1)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.validateAuth()).rejects.toBeInstanceOf(ApiError);
  });

  test("handles an empty response body", async () => {
    const mock = makeFetch([new Response(null, { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.deleteShowVote(5);

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/user/votes/shows/5");
  });

  test("rejects a missing auth email before issuing a request", () => {
    const mock = makeFetch([jsonResponse({ token: "t" })]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.startAuth({ email: "" })).toThrow("email is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(TAG)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });

    await expect(client.listTags()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a stalled request once the timeout elapses", async () => {
    const stalledFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        if (signal.aborted) {
          reject(new DOMException("aborted", "AbortError"));
          return;
        }
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof globalThis.fetch;
    const client = createClient({ fetch: stalledFetch, maxRetries: 0, timeoutMs: 5 });

    await expect(client.listShowVotes()).rejects.toBeDefined();
  });
});

describe("MCP tool handlers", () => {
  test("createTag handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(TAG, 201)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "createTag");
    if (!tool) throw new Error("createTag tool missing");
    const parsed = tool.inputSchema.safeParse({ name: "favourite" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as Tag;

    expect(result.id).toBe(7);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ name: "favourite" });
  });

  test("tagShow handler interpolates both path parameters", async () => {
    const mock = makeFetch([jsonResponse({ show_id: 82 })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "tagShow");
    if (!tool) throw new Error("tagShow tool missing");

    const result = (await tool.handler({ tag_id: 7, show_id: 82 })) as { show_id?: number };

    expect(result.show_id).toBe(82);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/user/tags/7/shows/82");
  });

  test("postScrobbleShows handler splits query parameters from the body", async () => {
    const mock = makeFetch([jsonResponse([{ code: 200 }])]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "postScrobbleShows");
    if (!tool) throw new Error("postScrobbleShows tool missing");

    await tool.handler({ tvmaze_id: 82, episodes: [{ season: 1, episode: 2, type: 0 }] });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("tvmaze_id")).toBe("82");
    expect(JSON.parse(mock.calls[0]?.body ?? "[]")).toEqual([{ season: 1, episode: 2, type: 0 }]);
  });

  test("input schemas reject invalid payloads", () => {
    const createTag = findTool("createTag");
    expect(createTag?.inputSchema.safeParse({ name: "" }).success).toBe(false);
    expect(createTag?.inputSchema.safeParse({ name: "a", extra: 1 }).success).toBe(false);
    const voteEpisode = findTool("voteEpisode");
    expect(voteEpisode?.inputSchema.safeParse({ episode_id: 1, vote: 11 }).success).toBe(false);
    expect(voteEpisode?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handler rejects input that fails schema validation", async () => {
    const tool = findTool("deleteTag");
    if (!tool) throw new Error("deleteTag tool missing");

    await expect(tool.handler({ tag_id: "seven" })).rejects.toBeDefined();
  });
});
