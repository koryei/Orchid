import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FaceCheckClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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
      body: init?.body,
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

const infoPayload = { faces: 212417831, has_credits_to_search: true, is_online: true, remaining_credits: 12987 };

const searchPayload = {
  code: "200",
  id_search: "3vdi8t-s_8DAAA7D5E784616",
  message: null,
  progress: 100,
  output: {
    items: [
      { guid: "abc", index: 1, indexDB: 42, score: 98, url: "https://example.test/face.jpg", group: 0 },
    ],
    max_score: 98,
    images_in_bundle: 1,
    scaned_till_index: 100,
    tookSeconds: 1.5,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /api/delete_pic",
      "POST /api/info",
      "POST /api/search",
      "POST /api/upload_pic",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("FaceCheckClient", () => {
  test("getInfo posts to /api/info with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(infoPayload));
    const client = new FaceCheckClient({ fetch, apiKey: "jwt-token" });
    const info = await client.getInfo();
    expect(info.remaining_credits).toBe(12987);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://facecheck.id/api/info");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deletePic forwards id_search and id_pic as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "200", message: "deleted" }));
    const client = createClient({ fetch });
    const result = await client.deletePic({ id_search: "abc", id_pic: "def" });
    expect(result.code).toBe("200");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/delete_pic");
    expect(url.searchParams.get("id_search")).toBe("abc");
    expect(url.searchParams.get("id_pic")).toBe("def");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("search serialises the SearchData body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const client = new FaceCheckClient({ fetch, baseUrl: "https://example.test/api/" });
    const response = await client.search({ id_search: "abc", with_progress: true, demo: false });
    expect(response.output?.max_score).toBe(98);
    expect(response.output?.items?.[0]?.url).toBe("https://example.test/face.jpg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/api/search");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      id_search: "abc",
      with_progress: true,
      demo: false,
    });
  });

  test("uploadPic builds a multipart body with id_search and images", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "200", id_search: "abc" }));
    const client = new FaceCheckClient({ fetch });
    await client.uploadPic({ id_search: "abc", images: ["data:image/jpeg;base64,AAAA"] });
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    const form = body as FormData;
    expect(form.get("id_search")).toBe("abc");
    expect(form.getAll("images")).toHaveLength(1);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new FaceCheckClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/info")).toThrow(
      "Unsupported protocol"
    );
    const client = new FaceCheckClient({ baseUrl: "https://example.test/v1" });
    expect(client.buildUrl("/api/info").toString()).toBe("https://example.test/v1/api/info");
    expect(client.buildUrl("/api/delete_pic", { id_search: "a b" }).searchParams.get("id_search")).toBe(
      "a b"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(infoPayload)
    );
    const client = new FaceCheckClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInfo()).resolves.toEqual(infoPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new FaceCheckClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new FaceCheckClient({ fetch, maxRetries: 3 });
    await expect(client.getInfo()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FaceCheckClient({ fetch, maxRetries: 0 });
    await expect(client.getInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new FaceCheckClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getInfo({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new FaceCheckClient({
      fetch: mockFetch(() => json(infoPayload)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getInfo()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(infoPayload));
    const tools = createMcpTools(new FaceCheckClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_info");
    if (!tool) {
      throw new Error("get_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(infoPayload));
  });

  test("search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new FaceCheckClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search", { id_search: "../secret" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("search", { id_search: "abc", status_only: true });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upload_pic handler forwards multipart data and returns the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "200", id_search: "abc" }));
    const server = createMcpServer(new FaceCheckClient({ fetch }));
    const result = await server.callTool("upload_pic", { id_search: "abc", images: ["AAAA"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ code: "200", id_search: "abc" });
    expect((calls[0]?.body as FormData).get("id_search")).toBe("abc");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new FaceCheckClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-facecheck.id-v1.02-openapi");
  });
});
