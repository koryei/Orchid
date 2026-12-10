import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Evaluate,
  type FetchLike,
  type ImageList,
  type OCR,
  type Screen,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: unknown;
}

interface Mock {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): Mock {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

const IMAGE_LISTS: readonly ImageList[] = [
  { Id: 99083, Name: "RacyContentList", Description: "List of images with racy content" },
  { Id: 89117, Name: "AbuseContentList" },
];

const EVALUATE_RESULT: Evaluate = {
  AdultClassificationScore: 0.021,
  IsImageAdultClassified: false,
  IsImageRacyClassified: false,
  RacyClassificationScore: 0.045,
  Result: false,
  Status: { Code: 3000, Description: "OK" },
  TrackingId: "tracking-id",
};

const OCR_RESULT: OCR = {
  Language: "eng",
  Text: "hello world",
  Candidates: [{ Confidence: 0.9, Text: "hello world" }],
};

const SCREEN_RESULT: Screen = {
  Language: "eng",
  OriginalText: "some text",
  NormalizedText: "some text",
  Terms: [{ Index: 0, ListId: 0, OriginalIndex: 0, Term: "text" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) of the OpenAPI document", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(SDK_ENDPOINTS.length).toBe(48);
    expect(keys.has("GET /contentmoderator/lists/v1.0/imagelists")).toBe(true);
    expect(keys.has("POST /contentmoderator/lists/v1.0/imagelists/{listId}/images")).toBe(true);
    expect(keys.has("POST /contentmoderator/moderate/v1.0/ProcessText/Screen/")).toBe(true);
    expect(keys.has("PUT /contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/transcript")).toBe(true);
    expect(keys.has("POST /contentmoderator/moderate/v1.0/ProcessImage/OCR?overload=url")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listManagementImageListsGetAll sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_LISTS));
    const client = new OrchidClient({ fetch, subscriptionKey: "secret-key" });
    const result = await client.listManagementImageListsGetAll();
    expect(result).toEqual(IMAGE_LISTS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/contentmoderator/lists/v1.0/imagelists");
  });

  test("image list create posts JSON with the content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: 89023, Name: "ImageList B" }));
    const client = createClient({ fetch });
    const created = await client.listManagementImageListsCreate({ Name: "ImageList B" });
    expect(created.Id).toBe(89023);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ Name: "ImageList B" });
  });

  test("image list paths encode path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: 1, Name: "list" }));
    const client = new OrchidClient({ fetch });
    await client.listManagementImageListsGetDetails({ listId: "123 456" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/contentmoderator/lists/v1.0/imagelists/123%20456");
  });

  test("imageModerationEvaluate forwards CacheImage and language query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(EVALUATE_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.imageModerationEvaluate({ CacheImage: true, language: "eng" });
    expect(result).toEqual(EVALUATE_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/contentmoderator/moderate/v1.0/ProcessImage/Evaluate");
    expect(url.searchParams.get("CacheImage")).toBe("true");
    expect(url.searchParams.get("language")).toBe("eng");
    expect(calls[0]?.method).toBe("POST");
  });

  test("imageModerationOCRUrlInput posts the url body with the overload query", async () => {
    const { fetch, calls } = mockFetch(() => json(OCR_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.imageModerationOCRUrlInput({
      DataRepresentation: "URL",
      Value: "https://example.test/y.png",
    });
    expect(result).toEqual(OCR_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("overload")).toBe("url");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      DataRepresentation: "URL",
      Value: "https://example.test/y.png",
    });
  });

  test("imageModerationOCRFileInput uploads binary content with the blob type", async () => {
    const { fetch, calls } = mockFetch(() => json(OCR_RESULT));
    const client = new OrchidClient({ fetch });
    const image = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });
    await client.imageModerationOCRFileInput(image);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("overload")).toBe("stream");
    expect(calls[0]?.headers.get("Content-Type")).toBe("image/png");
    expect(calls[0]?.body).toBeInstanceOf(Blob);
  });

  test("textModerationScreenText sends a text body with text/plain content type", async () => {
    const { fetch, calls } = mockFetch(() => json(SCREEN_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.textModerationScreenText({ language: "eng", classify: true }, "some text");
    expect(result).toEqual(SCREEN_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/contentmoderator/moderate/v1.0/ProcessText/Screen/");
    expect(url.searchParams.get("language")).toBe("eng");
    expect(url.searchParams.get("classify")).toBe("true");
    expect(calls[0]?.headers.get("Content-Type")?.startsWith("text/plain")).toBe(true);
    expect(calls[0]?.body).toBe("some text");
  });

  test("textModerationDetectLanguage posts the raw text", async () => {
    const { fetch, calls } = mockFetch(() => json({ DetectedLanguage: "eng" }));
    const client = new OrchidClient({ fetch });
    const result = await client.textModerationDetectLanguage("hello");
    expect(result.DetectedLanguage).toBe("eng");
    expect(calls[0]?.body).toBe("hello");
  });

  test("term endpoints interpolate list Id, term and language", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.listManagementTermDeleteTerm({ listId: "89003", term: "hell", language: "eng" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/contentmoderator/lists/v1.0/termlists/89003/terms/hell");
    expect(url.searchParams.get("language")).toBe("eng");
  });

  test("reviews endpoints build team and review paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ReviewId: "r1", VideoFrames: [] }));
    const client = new OrchidClient({ fetch });
    await client.reviewsGetVideoFrames({
      teamName: "ModeratorTeam",
      reviewId: "r1",
      startSeed: 10,
      noOfRecords: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/contentmoderator/review/v1.0/teams/ModeratorTeam/reviews/r1/frames");
    expect(url.searchParams.get("startSeed")).toBe("10");
    expect(url.searchParams.get("noOfRecords")).toBe("5");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(IMAGE_LISTS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listManagementImageListsGetAll()).resolves.toEqual(IMAGE_LISTS);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Error: { Code: "503", Message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listManagementImageListsGetAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Error: { Code: "503", Message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Error: { Code: "401" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listManagementImageListsGetAll()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listManagementImageListsGetAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, backslash paths and missing path params", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/contentmoderator/lists/v1.0/imagelists")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/content\\moderator")).toThrow("Invalid endpoint path");
    expect(() => client.listManagementImageListsDelete({ listId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("keeps protocol relative paths on the configured origin", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("//evil.test/path");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/evil.test/path");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(IMAGE_LISTS));
    const client = new OrchidClient({ fetch, subscriptionKey: "a\r\nb" });
    await expect(client.listManagementImageListsGetAll()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listManagementImageListsGetAll({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(48);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(48);
    expect(keys).toContain("POST /contentmoderator/review/v1.0/teams/{teamName}/jobs");
    expect(keys).toContain("POST /contentmoderator/moderate/v1.0/ProcessImage/Match?overload=stream");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("list_management_image_lists_get_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_LISTS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_management_image_lists_get_all");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(IMAGE_LISTS));
    expect(calls).toHaveLength(1);
  });

  test("image_moderation_evaluate handler forwards parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(EVALUATE_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "image_moderation_evaluate");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({ CacheImage: false, language: "eng" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(EVALUATE_RESULT));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("CacheImage")).toBe("false");
  });

  test("text_moderation_screen_text validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ Error: { Code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("text_moderation_screen_text", { language: "eng" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("text_moderation_screen_text", { text: "hi", language: "eng" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("reviews_add_video_transcript sends the transcript body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reviews_add_video_transcript", {
      teamName: "ModeratorTeam",
      reviewId: "r1",
      transcript: "WEBVTT\n",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe("WEBVTT\n");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/contentmoderator/review/v1.0/teams/ModeratorTeam/reviews/r1/transcript"
    );
  });

  test("listTools and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(IMAGE_LISTS)).fetch }));
    expect(server.listTools()).toHaveLength(48);
    expect(server.name).toContain("contentmoderator");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
