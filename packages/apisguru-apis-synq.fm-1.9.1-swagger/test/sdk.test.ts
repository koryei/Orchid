import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  fields: Record<string, string>;
}

async function readFields(init: RequestInit | undefined): Promise<Record<string, string>> {
  const body = init?.body;
  if (!(body instanceof FormData)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [key, value] of body.entries()) {
    out[key] = String(value);
  }
  return out;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const fields = await readFields(init);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, fields });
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

const video = {
  video_id: "5747740852d14db58f47a5858f0bbcf7",
  state: "created",
  userdata: {},
  created_at: "2017-03-07T12:03:34.477Z",
  updated_at: "2017-03-07T12:03:34.477Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /video/create",
      "POST /video/details",
      "POST /video/query",
      "POST /video/stream",
      "POST /video/update",
      "POST /video/upload",
      "POST /video/uploader",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("create posts multipart fields to /video/create", async () => {
    const { fetch, calls } = mockFetch(() => json(video));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.create({ userdata: { title: "Demo" } });
    expect(result).toEqual(video as typeof result);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.synq.fm/v1/video/create");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.fields.api_key).toBe("client-key");
    expect(calls[0]?.fields.userdata).toBe("{\"title\":\"Demo\"}");
  });

  test("details sends video_id and accepts a per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json(video));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.details({ videoId: "abc123", apiKey: "call-key" });
    expect(calls[0]?.fields).toEqual({ api_key: "call-key", video_id: "abc123" });
  });

  test("query returns an array of matched video objects", async () => {
    const { fetch, calls } = mockFetch(() => json([{ video_id: "abc123" }]));
    const client = new OrchidClient({ fetch });
    const result = await client.query({ filter: "video.state === 'created'", apiKey: "k" });
    expect(result).toEqual([{ video_id: "abc123" }]);
    expect(calls[0]?.url).toBe("https://api.synq.fm/v1/video/query");
    expect(calls[0]?.fields.filter).toBe("video.state === 'created'");
  });

  test("stream decodes the plain text stream information payload", async () => {
    const payload = {
      stream_url: "rtmp://stmr1.synq.fm/live/x",
      playback_url: "http://stmr1.synq.fm/abr/x.m3u8",
    };
    const { fetch } = mockFetch(() => new Response(JSON.stringify(payload), { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.stream({ videoId: "abc123", apiKey: "k" });
    expect(result).toEqual(payload as typeof result);
  });

  test("update sends the JavaScript source and video id", async () => {
    const { fetch, calls } = mockFetch(() => json(video));
    const client = new OrchidClient({ fetch });
    await client.update({ videoId: "v1", source: "video.userdata.title = 'x'", apiKey: "k" });
    expect(calls[0]?.fields).toEqual({
      api_key: "k",
      video_id: "v1",
      source: "video.userdata.title = 'x'",
    });
  });

  test("upload and uploader hit their own endpoints", async () => {
    const uploadParams = {
      action: "https://synqfm.s3.amazonaws.com/",
      key: "projects/x.mp4",
      acl: "public-read",
    };
    const uploaderInfo = { uploader_url: "https://uploader.synq.fm/uploader/123?token=abc" };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/video/upload") ? json(uploadParams) : json(uploaderInfo)
    );
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const uploadResult = await client.upload({ videoId: "v1" });
    expect(uploadResult).toEqual(uploadParams as typeof uploadResult);
    const uploaderResult = await client.uploader({ videoId: "v1", timeout: "30 minutes" });
    expect(uploaderResult).toEqual(uploaderInfo as typeof uploaderResult);
    expect(calls[0]?.url).toBe("https://api.synq.fm/v1/video/upload");
    expect(calls[1]?.url).toBe("https://api.synq.fm/v1/video/uploader");
    expect(calls[1]?.fields.timeout).toBe("30 minutes");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(video)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.details({ videoId: "v1" });
    expect(result).toEqual(video as typeof result);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.details({ videoId: "v1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.create()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for a non-JSON success payload", async () => {
    const { fetch } = mockFetch(() => new Response("plain-text-body", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result: unknown = await client.stream({ videoId: "v1" });
    expect(result).toBe("plain-text-body");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.details({ videoId: "v1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/video/create")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(video));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.create()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("details tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(video));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "video_details");
    if (!tool) {
      throw new Error("video_details tool missing");
    }
    const result = await tool.handler({ videoId: "v1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(video as Record<string, unknown>);
    expect(calls[0]?.fields.video_id).toBe("v1");
  });

  test("create tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_video", { userdata: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_video", { userdata: { title: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("query tool passes the filter through", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const result = await server.callTool("query_videos", { filter: "video.state === 'created'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[]");
    expect(calls[0]?.fields.filter).toBe("video.state === 'created'");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
