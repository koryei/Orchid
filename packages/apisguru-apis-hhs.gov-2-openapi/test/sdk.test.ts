import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /resources.json",
      "GET /resources/campaigns.json",
      "GET /resources/campaigns/{id}.json",
      "GET /resources/campaigns/{id}/media.json",
      "GET /resources/campaigns/{id}/syndicate.{format}",
      "GET /resources/languages.json",
      "GET /resources/languages/{id}.json",
      "GET /resources/media.json",
      "GET /resources/media/featured.json",
      "GET /resources/media/mostPopularMedia.{format}",
      "GET /resources/media/searchResults.json",
      "GET /resources/media/{id}.json",
      "GET /resources/media/{id}/content",
      "GET /resources/media/{id}/embed.json",
      "GET /resources/media/{id}/preview.jpg",
      "GET /resources/media/{id}/relatedMedia.{format}",
      "GET /resources/media/{id}/syndicate.{format}",
      "GET /resources/media/{id}/thumbnail.jpg",
      "GET /resources/media/{id}/youtubeMetaData.json",
      "GET /resources/mediaTypes.{format}",
      "GET /resources/sources.json",
      "GET /resources/sources/{id}.json",
      "GET /resources/sources/{id}/syndicate.{format}",
      "GET /resources/tags.{format}",
      "GET /resources/tags/tagLanguages.{format}",
      "GET /resources/tags/tagTypes.{format}",
      "GET /resources/tags/{id}.{format}",
      "GET /resources/tags/{id}/media.{format}",
      "GET /resources/tags/{id}/related.{format}",
      "GET /resources/tags/{id}/syndicate.{format}",
      "GET /resources/userMediaLists/{id}.json",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchResources forwards the mandatory q parameter", async () => {
    const payload = { meta: { status: 200 }, results: [{ id: 1 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchResources({ q: "vaccine", max: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/resources.json");
    expect(url.searchParams.get("q")).toBe("vaccine");
    expect(url.searchParams.get("max")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCampaign interpolates the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: 7, name: "Flu" }] }));
    const client = createClient({ fetch });
    const result = await client.getCampaign({ id: 7 });
    expect(result.results?.[0]?.name).toBe("Flu");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/resources/campaigns/7.json");
  });

  test("listMedia forwards every facet filter that is set", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listMedia({
      max: 10,
      offset: 20,
      sort: "-dateContentAuthored",
      order: "desc",
      mediaTypes: "image,video",
      name: "handwashing",
      languageIsoCode: "eng",
      sourceId: 3,
      tagIds: "1,2",
      createdBy: "hhs",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/resources/media.json");
    expect(url.searchParams.get("max")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("sort")).toBe("-dateContentAuthored");
    expect(url.searchParams.get("order")).toBe("desc");
    expect(url.searchParams.get("mediaTypes")).toBe("image,video");
    expect(url.searchParams.get("name")).toBe("handwashing");
    expect(url.searchParams.get("languageIsoCode")).toBe("eng");
    expect(url.searchParams.get("sourceId")).toBe("3");
    expect(url.searchParams.get("tagIds")).toBe("1,2");
    expect(url.searchParams.get("createdBy")).toBe("hhs");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listSources({ max: undefined, offset: 0, sort: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["offset"]);
  });

  test("syndicateMedia maps fontSize to the font-size query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: 1, content: "<p>hi</p>" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.syndicateMedia({
      id: 12,
      format: "html",
      fontSize: 14,
      stripScripts: true,
      imageMargin: "0,10,10,0",
    });
    expect(result.results?.[0]?.content).toBe("<p>hi</p>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/resources/media/12/syndicate.html");
    expect(url.searchParams.get("font-size")).toBe("14");
    expect(url.searchParams.get("stripScripts")).toBe("true");
    expect(url.searchParams.get("imageMargin")).toBe("0,10,10,0");
  });

  test("listTags renders the format path segment and filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: 3, name: "flu" }] }));
    const client = new OrchidClient({ fetch });
    await client.listTags({ format: "xml", mediaId: 99, typeName: "topic", max: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/resources/tags.xml");
    expect(url.searchParams.get("mediaId")).toBe("99");
    expect(url.searchParams.get("typeName")).toBe("topic");
    expect(url.searchParams.get("max")).toBe("2");
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/v2/" });
    await client.listLanguages();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/resources/languages.json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorMessage: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSources()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "503", errorMessage: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSources().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "503", errorMessage: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMessage: "Invalid ID" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMedia({ id: 1 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSources()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSources({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/resources.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listSources()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getTag({ id: Number("1"), format: "../admin" })).rejects.toThrow(
      "Invalid path segment"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const unique = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(unique.size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_campaigns handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: 1, name: "Campaign" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_campaigns");
    if (!tool) {
      throw new Error("list_campaigns tool missing");
    }
    const result = await tool.handler({ max: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"results\":[{\"id\":1,\"name\":\"Campaign\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("max")).toBe("3");
  });

  test("get_media handler validates input and forwards the id", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: 42 }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_media", { id: "42" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_media", { id: 42 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/resources/media/42.json");
  });

  test("search_media handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorMessage: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_media", { q: "flu" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
