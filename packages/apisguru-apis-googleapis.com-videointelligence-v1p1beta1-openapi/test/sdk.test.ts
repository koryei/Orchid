import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LongRunningOperation,
} from "../src/client";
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
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const OPERATION: LongRunningOperation = {
  name: "projects/123/locations/us-east1/operations/abc",
  metadata: { "@type": "type.googleapis.com/google.cloud.videointelligence.v1p1beta1.AnnotateVideoProgress" },
  done: false,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["POST /v1p1beta1/videos:annotate"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("videointelligence.videos.annotate");
  });
});

describe("OrchidClient", () => {
  test("annotateVideo posts JSON to /v1p1beta1/videos:annotate and decodes the Operation", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const operation = await client.annotateVideo({
      inputUri: "gs://bucket/clip.mp4",
      features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
    });

    expect(operation.name).toBe(OPERATION.name);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://videointelligence.googleapis.com/v1p1beta1/videos:annotate");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/clip.mp4",
      features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
    });
  });

  test("annotateVideo forwards system parameters and the configured API key", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.annotateVideo(
      { inputUri: "gs://bucket/clip.mp4", videoContext: { segments: [{ startTimeOffset: "1s" }] } },
      { prettyPrint: true, alt: "json", xgafv: "2", quotaUser: "quota-a" }
    );

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/videos:annotate");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("quota-a");
    expect(JSON.parse(calls[0]?.body ?? "{}").videoContext.segments[0].startTimeOffset).toBe("1s");
  });

  test("a per-call key overrides the client key and a bearer token is attached", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch, apiKey: "client-key", accessToken: "secret-token" });
    await client.annotateVideo({ inputContent: "AAAA" }, { key: "call-key" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json(OPERATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.annotateVideo({ inputUri: "gs://b/c.mp4" })).resolves.toEqual(OPERATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.annotateVideo({ inputUri: "gs://b/c.mp4" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.annotateVideo({ inputUri: "gs://b/c.mp4" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.annotateVideo({ inputUri: "gs://b/c.mp4" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.annotateVideo({ inputUri: "gs://b/c.mp4" }, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1p1beta1/videos:annotate")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/v1p1beta1/videos:annotate").origin).toBe("https://example.test");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nB: c" } });
    await expect(client.annotateVideo({ inputUri: "gs://b/c.mp4" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v1p1beta1/videos:annotate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.operationId).toBe("videointelligence.videos.annotate");
    }
  });

  test("annotate_video handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "annotate_video");
    if (!tool) {
      throw new Error("annotate_video tool missing");
    }
    const result = await tool.handler({ request: { inputUri: "gs://bucket/clip.mp4", features: ["TEXT_DETECTION"] } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(OPERATION.name);
    expect(calls).toHaveLength(1);
  });

  test("annotate_video handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalidFeature = await server.callTool("annotate_video", { request: { features: ["NOPE"] } });
    expect(invalidFeature.isError).toBe(true);

    const invalidNesting = await server.callTool("annotate_video", { request: {}, extra: 1 });
    expect(invalidNesting.isError).toBe(true);

    const failure = await server.callTool("annotate_video", { request: { inputUri: "gs://bucket/clip.mp4" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("annotate_video accepts a full nested videoContext and system params", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("annotate_video", {
      request: {
        inputUri: "gs://bucket/clip.mp4",
        outputUri: "gs://bucket/out.json",
        locationId: "us-east1",
        features: ["SPEECH_TRANSCRIPTION", "PERSON_DETECTION"],
        videoContext: {
          segments: [{ startTimeOffset: "0s", endTimeOffset: "10s" }],
          speechTranscriptionConfig: { languageCode: "en-US", maxAlternatives: 2, filterProfanity: true },
          personDetectionConfig: { includeBoundingBoxes: true, includePoseLandmarks: true },
          labelDetectionConfig: { model: "builtin/latest", frameConfidenceThreshold: 0.4 },
        },
      },
      params: { prettyPrint: false, alt: "json" },
    });

    expect(result.isError).toBeUndefined();
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.features).toEqual(["SPEECH_TRANSCRIPTION", "PERSON_DETECTION"]);
    expect(body.videoContext.speechTranscriptionConfig.languageCode).toBe("en-US");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("alt")).toBe("json");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(OPERATION)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-videointelligence-v1p1beta1-openapi");
  });
});
