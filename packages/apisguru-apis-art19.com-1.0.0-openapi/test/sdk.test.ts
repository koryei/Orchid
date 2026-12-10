import { describe, expect, test } from "bun:test";
import {
  Art19Client,
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/vnd.api+json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SERIES_ID = "f2fd57b8-23c2-4e9f-b0a9-405648cdc7ab";
const EPISODE_ID = "ee10fd32-c808-493c-b804-0de9359a7203";
const IMAGE_ID = "7494968c-e16b-4a73-b0c9-dbf73ec49d1c";

const jsonApi = (data: unknown): string => JSON.stringify({ data });

describe("SDK endpoint manifest", () => {
  test("declares every ART19 operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(22);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has(`GET /episodes/{id}/next_sibling`)).toBe(true);
    expect(keys.has(`GET /series/{id}`)).toBe(true);
  });
});

describe("Art19Client", () => {
  test("fetches a series by id and parses the JSON:API document", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi({ id: SERIES_ID, type: "series" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch });
    const doc = await client.getSeriesById(SERIES_ID);
    expect(doc.data.id).toBe(SERIES_ID);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/series/${SERIES_ID}`);
  });

  test("sends JSON:API accept header and token authorization", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi([]) }]);
    const client = new Art19Client({
      baseUrl: "https://sandbox.art19.test",
      fetch,
      token: "secret-token",
      credential: "8f71320c-fdbc-4934-b3b9-f1eda4fb39a9",
    });
    await client.getNetworks();
    expect(calls[0]?.headers.get("accept")).toBe("application/vnd.api+json");
    expect(calls[0]?.headers.get("authorization")).toBe(
      'Token token="secret-token", credential="8f71320c-fdbc-4934-b3b9-f1eda4fb39a9"'
    );
  });

  test("serializes pagination, array ids and repeated enum filters", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi([]) }]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch });
    await client.getEpisodes({
      ids: [EPISODE_ID, SERIES_ID],
      pageNumber: 2,
      pageSize: 25,
      seriesId: SERIES_ID,
      published: true,
      sort: ["-released_at", "title"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/episodes");
    expect(url.searchParams.getAll("ids[]")).toEqual([EPISODE_ID, SERIES_ID]);
    expect(url.searchParams.get("page[number]")).toBe("2");
    expect(url.searchParams.get("page[size]")).toBe("25");
    expect(url.searchParams.get("series_id")).toBe(SERIES_ID);
    expect(url.searchParams.get("published")).toBe("true");
    expect(url.searchParams.get("sort")).toBe("-released_at,title");
  });

  test("repeats ids[] for the images collection endpoint", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi([]) }]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch });
    await client.getImages({ ids: [IMAGE_ID] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/images");
    expect(url.searchParams.get("ids[]")).toBe(IMAGE_ID);
  });

  test("rejects unsafe path parameters and CRLF header injection", async () => {
    const { fetch } = mockFetch([{ body: jsonApi({}) }]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch });
    await expect(client.getSeriesById("../admin")).rejects.toThrow();
    expect(() => buildUrl("https://sandbox.art19.test", "/series/{id}", { id: "a\\b" })).toThrow();
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("retries 429 responses honoring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "" },
      { body: jsonApi({ id: EPISODE_ID }) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch, baseDelayMs: 1 });
    const doc = await client.getEpisode(EPISODE_ID);
    expect(doc.data.id).toBe(EPISODE_ID);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and JSON:API errors for a 404", async () => {
    const errorBody = JSON.stringify({ errors: [{ status: "404", title: "Not Found" }] });
    const { fetch } = mockFetch([{ status: 404, body: errorBody }]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch, maxRetries: 0 });
    const failure = client.getSeason(SERIES_ID);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      expect((apiError.body as { errors: Array<{ title: string }> }).errors[0]?.title).toBe("Not Found");
    }
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://sandbox.art19.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getPerson(SERIES_ID)).rejects.toThrow();
  });

  test("passes the rss filter to sibling endpoints", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi({ id: EPISODE_ID }) }, { body: jsonApi({ id: EPISODE_ID }) }]);
    const client = createClient({ baseUrl: "https://sandbox.art19.test", fetch });
    await client.getEpisodeNextSibling(EPISODE_ID, { rss: true });
    await client.getEpisodePreviousSibling(EPISODE_ID, { rss: false });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/episodes/${EPISODE_ID}/next_sibling`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("rss")).toBe("true");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/episodes/${EPISODE_ID}/previous_sibling`);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("rss")).toBe("false");
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi({ id: IMAGE_ID, type: "images" }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.art19.test", fetch });
    const result = (await callTool("art19_getImage", { id: IMAGE_ID }, context)) as { data: { id: string } };
    expect(result.data.id).toBe(IMAGE_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/images/${IMAGE_ID}`);
  });

  test("maps tool input onto query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: jsonApi([]) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.art19.test", fetch });
    await callTool(
      "art19_getSeriesCollection",
      { networkId: SERIES_ID, pageNumber: 1, pageSize: 50, sort: "title" },
      context
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/series");
    expect(url.searchParams.get("network_id")).toBe(SERIES_ID);
    expect(url.searchParams.get("page[size]")).toBe("50");
    expect(url.searchParams.get("sort")).toBe("title");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://sandbox.art19.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("art19_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("art19_getImage", { id: "not-a-uuid" }, context)).rejects.toThrow();
    await expect(callTool("art19_getNetwork", { id: SERIES_ID, extra: 1 }, context)).rejects.toThrow();
  });
});
