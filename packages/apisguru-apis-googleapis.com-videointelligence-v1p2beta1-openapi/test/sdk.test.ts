import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  VIDEO_FEATURES,
  VideoIntelligenceClient,
  createClient,
  type Operation,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const OPERATION = {
  name: "projects/123/locations/us-east1/operations/abc",
  metadata: { "@type": "type.googleapis.com/google.cloud.videointelligence.v1p2beta1.AnnotateVideoProgress" },
  done: true,
  response: {
    annotationResults: [
      {
        inputUri: "gs://bucket/video.mp4",
        segmentLabelAnnotations: [
          { entity: { entityId: "/m/01", description: "car" }, segments: [{ confidence: 0.9 }] },
        ],
        shotAnnotations: [{ startTimeOffset: "0s", endTimeOffset: "2s" }],
      },
    ],
  },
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
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(MCP_TOOLS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/v1p2beta1/videos:annotate");
    expect(endpoint?.operationId).toBe("videointelligence.videos.annotate");
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/v1p2beta1/videos:annotate");
    expect(tool?.operationId).toBe("videointelligence.videos.annotate");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("annotateVideo")?.path).toBe("/v1p2beta1/videos:annotate");
    expect(findTool("doesNotExist")).toBeUndefined();
  });

  test("exposes the documented video feature enum", () => {
    expect(VIDEO_FEATURES).toContain("LABEL_DETECTION");
    expect(VIDEO_FEATURES).toContain("PERSON_DETECTION");
    expect(VIDEO_FEATURES.length).toBe(10);
  });
});

describe("VideoIntelligenceClient", () => {
  test("annotates a video from a Cloud Storage URI", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    const operation = await client.annotateVideo({
      inputUri: "gs://bucket/video.mp4",
      features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
    });

    expect(operation.name).toBe("projects/123/locations/us-east1/operations/abc");
    expect(operation.done).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(DEFAULT_BASE_URL);
    expect(url.pathname).toBe("/v1p2beta1/videos:annotate");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/video.mp4",
      features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
    });
  });

  test("forwards query parameters and the bearer token", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = new VideoIntelligenceClient({ fetch: mock.fetch, token: "ya29.token" });

    await client.annotateVideo(
      { inputContent: "AAAA", features: ["TEXT_DETECTION"] },
      { alt: "json", prettyPrint: true, quotaUser: "quota-1", xgafv: "2", fields: "name,done" }
    );

    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("fields")).toBe("name,done");
    expect(call?.headers.authorization).toBe("Bearer ya29.token");
  });

  test("applies the configured API key to every request", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key-123" });

    await client.annotateVideo({ inputUri: "gs://bucket/a.mp4" });

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("key")).toBe("key-123");
  });

  test("rejects requests without an input source before calling fetch", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.annotateVideo({ features: ["LABEL_DETECTION"] })).toThrow(
      "Either inputUri or inputContent is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects requests with both inputUri and inputContent", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() =>
      client.annotateVideo({ inputUri: "gs://bucket/a.mp4", inputContent: "AAAA" })
    ).toThrow("inputUri and inputContent are mutually exclusive");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects unknown annotation features", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() =>
      client.annotateVideo({ inputUri: "gs://bucket/a.mp4", features: ["NOT_A_FEATURE"] })
    ).toThrow("Unknown video feature: NOT_A_FEATURE");
    expect(mock.calls.length).toBe(0);
  });

  test("passes the full video context through to the request body", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    await client.annotateVideo({
      inputUri: "gs://bucket/a.mp4",
      features: ["SPEECH_TRANSCRIPTION"],
      locationId: "us-east1",
      outputUri: "gs://bucket/out.json",
      videoContext: {
        segments: [{ startTimeOffset: "0s", endTimeOffset: "10s" }],
        speechTranscriptionConfig: { languageCode: "en-US", maxAlternatives: 2 },
      },
    });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/a.mp4",
      features: ["SPEECH_TRANSCRIPTION"],
      locationId: "us-east1",
      outputUri: "gs://bucket/out.json",
      videoContext: {
        segments: [{ startTimeOffset: "0s", endTimeOffset: "10s" }],
        speechTranscriptionConfig: { languageCode: "en-US", maxAlternatives: 2 },
      },
    });
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(OPERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const operation = await client.annotateVideo({ inputUri: "gs://bucket/a.mp4" });

    expect(operation.done).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(OPERATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const operation = await client.annotateVideo({ inputUri: "gs://bucket/a.mp4" });

    expect(operation.name).toBe(OPERATION.name);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 400, message: "bad request" } }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.annotateVideo({ inputUri: "gs://bucket/a.mp4" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.annotateVideo({ inputUri: "gs://bucket/a.mp4" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("handles an empty 204 response body", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });

    const operation = await client.annotateVideo({ inputUri: "gs://bucket/a.mp4" });

    expect(operation).toBeUndefined();
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });

    await expect(client.annotateVideo({ inputUri: "gs://bucket/a.mp4" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.annotateVideo({ inputUri: "gs://bucket/a.mp4" })).rejects.toThrow(
      "Unsupported protocol: file:"
    );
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

    await expect(client.annotateVideo({ inputUri: "gs://bucket/a.mp4" })).rejects.toBeDefined();
  });

  test("setToken and setApiKey update subsequent requests", async () => {
    const mock = makeFetch([jsonResponse(OPERATION), jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    await client.annotateVideo({ inputUri: "gs://bucket/a.mp4" });
    client.setToken("token-2");
    client.setApiKey("key-2");
    await client.annotateVideo({ inputUri: "gs://bucket/a.mp4" });

    expect(mock.calls[0]?.headers.authorization).toBeUndefined();
    expect(mock.calls[1]?.headers.authorization).toBe("Bearer token-2");
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("key")).toBe("key-2");
  });

  test("awaitOperation polls until the operation is done", async () => {
    const pending: Operation = { name: "operations/1", done: false };
    const finished: Operation = { name: "operations/1", done: true, response: { ok: true } };
    const queue: Operation[] = [pending, finished];
    const client = createClient({});

    const result = await client.awaitOperation(async () => queue.shift() ?? finished, "operations/1");

    expect(result.done).toBe(true);
    expect(result.response).toEqual({ ok: true });
  });
});

describe("MCP tool handlers", () => {
  test("annotateVideo handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "annotateVideo");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      inputUri: "gs://bucket/video.mp4",
      features: ["LABEL_DETECTION"],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as Operation;
    expect(result.name).toBe(OPERATION.name);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/video.mp4",
      features: ["LABEL_DETECTION"],
    });
  });

  test("annotateVideo handler forwards query options", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "annotateVideo");
    if (!tool) throw new Error("annotateVideo tool missing");

    await tool.handler({ inputContent: "AAAA", alt: "json", prettyPrint: false, xgafv: "1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("$.xgafv")).toBe("1");
  });

  test("input schema requires an input source", () => {
    const tool = findTool("annotateVideo");
    expect(tool?.inputSchema.safeParse({ features: ["LABEL_DETECTION"] }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ inputUri: "gs://b/a.mp4", inputContent: "AAAA" }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ inputUri: "gs://b/a.mp4" }).success).toBe(true);
  });

  test("input schema rejects unknown fields and invalid enums", () => {
    const tool = findTool("annotateVideo");
    expect(tool?.inputSchema.safeParse({ inputUri: "gs://b/a.mp4", extra: 1 }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ inputUri: "gs://b/a.mp4", features: ["NOPE"] }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ inputUri: "gs://b/a.mp4", alt: "xml" }).success).toBe(false);
  });

  test("handler rejects input that fails schema validation", async () => {
    const tool = findTool("annotateVideo");
    if (!tool) throw new Error("annotateVideo tool missing");

    await expect(tool.handler({ inputUri: 42 })).rejects.toBeDefined();
    await expect(tool.handler({})).rejects.toBeDefined();
  });
});
