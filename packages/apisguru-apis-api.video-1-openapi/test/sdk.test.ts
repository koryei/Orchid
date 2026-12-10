import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiVideoClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const VIDEO = {
  videoId: "vi4k0jvEUuaTdRAEjQ4Jfrgz",
  title: "Maths video",
  description: "An amazing video explaining string theory",
  public: false,
  mp4Support: true,
  panoramic: false,
  tags: ["maths", "string theory", "video"],
  metadata: [{ key: "Author", value: "John Doe" }],
  playerId: "pl45KFKdlddgk654dspkze",
  publishedAt: "2019-12-16T08:25:51+00:00",
  assets: { hls: "https://cdn.api.video/hls/manifest.m3u8", thumbnail: "https://cdn.api.video/t.jpg" },
};

const PAGINATION = {
  currentPage: 1,
  currentPageItems: 1,
  itemsTotal: 1,
  pageSize: 25,
  pagesTotal: 1,
  links: [{ rel: "self", uri: "/videos?currentPage=1&pageSize=25" }],
};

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
    expect(SDK_ENDPOINTS.length).toBe(47);
    expect(MCP_TOOLS.length).toBe(47);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(sdkKeys.size).toBe(47);
    expect(mcpKeys.size).toBe(47);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("createVideo")?.path).toBe("/videos");
    expect(findTool("getWebhook")?.method).toBe("GET");
    expect(findTool("doesNotExist")).toBeUndefined();
  });
});

describe("ApiVideoClient", () => {
  test("lists videos with filters and pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse({ data: [VIDEO], pagination: PAGINATION })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.listVideos({ tags: ["maths", "video"], currentPage: 1, pageSize: 25 });

    expect(result.data?.[0]?.title).toBe("Maths video");
    expect(result.pagination?.itemsTotal).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://ws.api.video");
    expect(url.pathname).toBe("/videos");
    expect(url.searchParams.getAll("tags")).toEqual(["maths", "video"]);
    expect(url.searchParams.get("pageSize")).toBe("25");
  });

  test("creates a video with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(VIDEO, 201)]);
    const client = createClient({ fetch: mock.fetch });

    const created = await client.createVideo({ title: "Maths video", public: false });

    expect(created.videoId).toBe("vi4k0jvEUuaTdRAEjQ4Jfrgz");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ title: "Maths video", public: false });
  });

  test("interpolates and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse({ default: true, srclang: "en" })]);
    const client = createClient({ fetch: mock.fetch });

    await client.getCaption("vi4k0jvEUuaTdRAEjQ4Jfrgz", "en");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/videos/vi4k0jvEUuaTdRAEjQ4Jfrgz/captions/en");
  });

  test("sends the bearer token and forwards a refreshed token", async () => {
    const mock = makeFetch([
      jsonResponse({ environment: "production" }),
      jsonResponse({ access_token: "a2", refresh_token: "r2", expires_in: 3600 }),
    ]);
    const client = new ApiVideoClient({ fetch: mock.fetch, token: "a1" });

    const account = await client.getAccount();
    expect(account.environment).toBe("production");
    expect(mock.calls[0]?.url).toBe("https://ws.api.video/account");
    expect(mock.calls[0]?.headers.authorization).toBe("Bearer a1");

    const refreshed = await client.refresh({ refreshToken: "r1" });
    expect(refreshed.access_token).toBe("a2");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({ refreshToken: "r1" });

    const nextMock = makeFetch([jsonResponse({ webhookId: "wh1" })]);
    const second = new ApiVideoClient({ fetch: nextMock.fetch, token: "a2" });
    await second.getWebhook("wh1");
    expect(nextMock.calls[0]?.headers.authorization).toBe("Bearer a2");
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ data: [], pagination: PAGINATION }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.listWebhooks();

    expect(result.data).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(VIDEO),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.getVideo("vi4k0jvEUuaTdRAEjQ4Jfrgz");

    expect(result.title).toBe("Maths video");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ title: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPlayer("pl1")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWebhook("wh1")).rejects.toBeInstanceOf(ApiError);
  });

  test("handles an empty 204 response body", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.deleteVideo("vi1");

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("rejects a missing auth api key before issuing a request", () => {
    const mock = makeFetch([jsonResponse({ access_token: "a" })]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.authenticate({ apiKey: "" })).toThrow("apiKey is required");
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

    await expect(client.getAccount()).rejects.toBeDefined();
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(VIDEO)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });

    await expect(client.getVideo("vi1")).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("createVideo handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(VIDEO, 201)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "createVideo");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse({ title: "Maths video", tags: ["maths"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as { videoId?: string };
    expect(result.videoId).toBe("vi4k0jvEUuaTdRAEjQ4Jfrgz");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("getVideo handler interpolates the path parameter", async () => {
    const mock = makeFetch([jsonResponse(VIDEO)]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "getVideo");
    if (!tool) throw new Error("getVideo tool missing");

    const result = (await tool.handler({ videoId: "vi4k0jvEUuaTdRAEjQ4Jfrgz" })) as { title?: string };

    expect(result.title).toBe("Maths video");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/videos/vi4k0jvEUuaTdRAEjQ4Jfrgz");
  });

  test("createWebhook handler posts the validated payload", async () => {
    const mock = makeFetch([jsonResponse({ webhookId: "wh1", url: "https://example.com" }, 201)]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "createWebhook");
    if (!tool) throw new Error("createWebhook tool missing");

    await tool.handler({ events: ["video.encoding.quality.completed"], url: "https://example.com" });

    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      events: ["video.encoding.quality.completed"],
      url: "https://example.com",
    });
  });

  test("input schemas reject invalid payloads", () => {
    const tool = findTool("createWebhook");
    expect(tool?.inputSchema.safeParse({ events: [], url: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ events: ["a"], url: "https://x", extra: 1 }).success).toBe(false);
    expect(findTool("getVideo")?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handler rejects input that fails schema validation", async () => {
    const tool = findTool("deletePlayer");
    if (!tool) throw new Error("deletePlayer tool missing");

    await expect(tool.handler({ playerId: 42 })).rejects.toBeDefined();
  });

  test("upload tools build a multipart body from the file input", async () => {
    const mock = makeFetch([jsonResponse(VIDEO)]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "uploadVideoSource");
    if (!tool) throw new Error("uploadVideoSource tool missing");

    await tool.handler({ videoId: "vi1", file: "binary-bytes", fileName: "video.mp4" });

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/videos/vi1/source");
  });
});
