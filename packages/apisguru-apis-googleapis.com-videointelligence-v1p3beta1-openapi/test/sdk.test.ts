import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, VideoIntelligenceClient, createClient } from "../src/client.js";
import { AnnotateVideoInput, MCP_TOOLS, createAnnotateVideoTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  contentType: string | null;
}

const OPERATION = {
  name: "projects/123/locations/us-east1/operations/abc",
  done: false,
  metadata: { "@type": "type.googleapis.com/google.cloud.videointelligence.v1p3beta1.AnnotateVideoProgress" },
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

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      contentType: new Headers(init?.headers).get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /v1p3beta1/videos:annotate", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/v1p3beta1/videos:annotate");
    expect(endpoint?.operationId).toBe("videointelligence.videos.annotate");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/v1p3beta1/videos:annotate");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("annotate_video")?.operationId).toBe("videointelligence.videos.annotate");
  });
});

describe("VideoIntelligenceClient", () => {
  test("posts the annotation request to the videos:annotate path", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.annotateVideo({
      body: {
        inputUri: "gs://bucket/clip.mp4",
        features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
      },
    });

    expect(result.name).toBe("projects/123/locations/us-east1/operations/abc");
    expect(result.done).toBe(false);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://videointelligence.googleapis.com");
    expect(url.pathname).toBe("/v1p3beta1/videos:annotate");
    expect(call?.contentType).toBe("application/json");
    const sent = JSON.parse(call?.body ?? "{}");
    expect(sent.inputUri).toBe("gs://bucket/clip.mp4");
    expect(sent.features).toEqual(["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"]);
  });

  test("serializes query parameters for auth, quota and partial responses", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = new VideoIntelligenceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.annotateVideo({
      body: { inputUri: "gs://bucket/clip.mp4", features: ["OBJECT_TRACKING"] },
      access_token: "token-value",
      quotaUser: "user-1",
      fields: "name,done",
      prettyPrint: true,
      alt: "json",
      xgafv: "2",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("access_token")).toBe("token-value");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("fields")).toBe("name,done");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBeNull();
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 429 } }, 429, { "Retry-After": "0" }),
      jsonResponse(OPERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.annotateVideo({ body: { inputUri: "gs://bucket/a.mp4", features: ["LABEL_DETECTION"] } });

    expect(result.name).toBe(OPERATION.name);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(OPERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.annotateVideo({ body: { inputUri: "gs://bucket/b.mp4", features: ["TEXT_DETECTION"] } });

    expect(result.done).toBe(false);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 400, message: "invalid" } }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.annotateVideo({ body: { inputUri: "gs://bucket/c.mp4", features: ["LABEL_DETECTION"] } })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.annotateVideo({ body: { inputUri: "gs://bucket/d.mp4", features: ["LABEL_DETECTION"] } })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof globalThis.fetch;
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0, baseDelayMs: 1 });

    await expect(
      client.annotateVideo({ body: { inputUri: "gs://bucket/e.mp4", features: ["LABEL_DETECTION"] } })
    ).rejects.toThrow();
  });

  test("rejects CRLF injection in configured header values", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });

    await expect(
      client.annotateVideo({ body: { inputUri: "gs://bucket/f.mp4", features: ["LABEL_DETECTION"] } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("annotate_video handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const tool = createAnnotateVideoTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      inputUri: "gs://bucket/mcp.mp4",
      features: ["SPEECH_TRANSCRIPTION"],
      videoContext: {
        speechTranscriptionConfig: { languageCode: "en-US", maxAlternatives: 3 },
        segments: [{ startTimeOffset: "0s", endTimeOffset: "10s" }],
      },
      apiKey: "api-key-value",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.done).toBe(false);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key-value");
    const sent = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(sent.features).toEqual(["SPEECH_TRANSCRIPTION"]);
    expect(sent.videoContext.speechTranscriptionConfig.languageCode).toBe("en-US");
    expect(sent.videoContext.segments[0].endTimeOffset).toBe("10s");
  });

  test("annotate_video schema rejects an empty feature list", () => {
    const parsed = AnnotateVideoInput.safeParse({ inputUri: "gs://bucket/x.mp4", features: [] });
    expect(parsed.success).toBe(false);
  });

  test("annotate_video schema rejects unknown properties", () => {
    const parsed = AnnotateVideoInput.safeParse({
      inputUri: "gs://bucket/x.mp4",
      features: ["LABEL_DETECTION"],
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });

  test("annotate_video schema rejects inputUri combined with inputContent", () => {
    const parsed = AnnotateVideoInput.safeParse({
      inputUri: "gs://bucket/x.mp4",
      inputContent: "AAAA",
      features: ["LABEL_DETECTION"],
    });
    expect(parsed.success).toBe(false);
  });

  test("annotate_video schema requires an input source", () => {
    const parsed = AnnotateVideoInput.safeParse({ features: ["LABEL_DETECTION"] });
    expect(parsed.success).toBe(false);
  });

  test("annotate_video schema rejects unknown feature names", () => {
    const parsed = AnnotateVideoInput.safeParse({ inputUri: "gs://bucket/x.mp4", features: ["NOT_A_FEATURE"] });
    expect(parsed.success).toBe(false);
  });
});
