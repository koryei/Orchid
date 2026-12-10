import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CustomVisionPredictionClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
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

const PROJECT_ID = "64b822c5-8082-4b36-a426-27225f4aa18c";
const MODEL = "MyModel1";
const IMAGE_URL = "https://example.test/cat.jpg";
const PREDICTION = {
  created: "2019-03-06T02:15:00Z",
  id: "951098b2-9b69-427b-bddb-d5cb618874e3",
  iteration: "fe1e83c4-6f50-4899-9544-6bb08cf0e15a",
  predictions: [{ probability: 0.05149666, tagId: "e31ff107-5505-4753-be42-b369b21b026c", tagName: "Hemlock" }],
  project: PROJECT_ID,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /{projectId}/classify/iterations/{publishedName}/image",
      "POST /{projectId}/classify/iterations/{publishedName}/image/nostore",
      "POST /{projectId}/classify/iterations/{publishedName}/url",
      "POST /{projectId}/classify/iterations/{publishedName}/url/nostore",
      "POST /{projectId}/detect/iterations/{publishedName}/image",
      "POST /{projectId}/detect/iterations/{publishedName}/image/nostore",
      "POST /{projectId}/detect/iterations/{publishedName}/url",
      "POST /{projectId}/detect/iterations/{publishedName}/url/nostore",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CustomVisionPredictionClient", () => {
  test("classifyImageUrl posts JSON to the resolved classify url path", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new CustomVisionPredictionClient({ fetch, predictionKey: "secret-key" });
    const result = await client.classifyImageUrl(PROJECT_ID, MODEL, IMAGE_URL, { application: "orchid" });
    expect(result).toEqual(PREDICTION as never);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      `/customvision/v3.0/prediction/${PROJECT_ID}/classify/iterations/${MODEL}/url`
    );
    expect(url.searchParams.get("application")).toBe("orchid");
    expect(call?.headers.get("Prediction-Key")).toBe("secret-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual({ url: IMAGE_URL });
  });

  test("classifyImageUrlWithNoStore and detectImageUrlWithNoStore hit the nostore paths", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = createClient({ fetch });
    await client.classifyImageUrlWithNoStore(PROJECT_ID, MODEL, { url: IMAGE_URL });
    await client.detectImageUrlWithNoStore(PROJECT_ID, MODEL, IMAGE_URL);
    const paths = calls.map((call) => new URL(call.url).pathname.split(`/${PROJECT_ID}/`)[1]);
    expect(paths).toEqual([`classify/iterations/${MODEL}/url/nostore`, `detect/iterations/${MODEL}/url/nostore`]);
  });

  test("classifyImage and detectImage send multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new CustomVisionPredictionClient({ fetch });
    await client.classifyImage(PROJECT_ID, MODEL, "binary-image-data");
    await client.detectImage(PROJECT_ID, MODEL, new Uint8Array([1, 2, 3]));
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    const first = calls[0]?.body as FormData;
    expect(first.get("imageData")).toBe("binary-image-data");
    const detectPath = new URL(calls[1]?.url ?? "").pathname;
    expect(detectPath).toBe(`/customvision/v3.0/prediction/${PROJECT_ID}/detect/iterations/${MODEL}/image`);
  });

  test("classifyImageWithNoStore and detectImageWithNoStore use nostore image paths", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new CustomVisionPredictionClient({ fetch });
    await client.classifyImageWithNoStore(PROJECT_ID, MODEL, "data");
    await client.detectImageWithNoStore(PROJECT_ID, MODEL, "data");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      `/customvision/v3.0/prediction/${PROJECT_ID}/classify/iterations/${MODEL}/image/nostore`
    );
    expect(paths[1]).toBe(`/customvision/v3.0/prediction/${PROJECT_ID}/detect/iterations/${MODEL}/image/nostore`);
  });

  test("detectImageUrl persists to the detect url path with a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new CustomVisionPredictionClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.detectImageUrl(PROJECT_ID, MODEL, IMAGE_URL);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/${PROJECT_ID}/detect/iterations/${MODEL}/url`);
    expect(url.searchParams.has("application")).toBe(false);
  });

  test("rejects missing path parameters and empty image urls", async () => {
    const { fetch } = mockFetch(() => json(PREDICTION));
    const client = new CustomVisionPredictionClient({ fetch });
    await expect(client.classifyImageUrl("", MODEL, IMAGE_URL)).rejects.toThrow(
      "Missing required path parameter: projectId"
    );
    await expect(client.classifyImageUrl(PROJECT_ID, MODEL, "")).rejects.toThrow("Image url must not be empty");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PREDICTION)
    );
    const client = new CustomVisionPredictionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.classifyImageUrl(PROJECT_ID, MODEL, IMAGE_URL)).resolves.toEqual(PREDICTION as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ErrorPrediction", message: "down" }, 503));
    const client = new CustomVisionPredictionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.detectImageUrl(PROJECT_ID, MODEL, IMAGE_URL).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ErrorPrediction", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad image" }, 400));
    const client = new CustomVisionPredictionClient({ fetch, maxRetries: 3 });
    await expect(client.classifyImage(PROJECT_ID, MODEL, "data")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CustomVisionPredictionClient({ fetch, maxRetries: 0 });
    await expect(client.detectImageUrl(PROJECT_ID, MODEL, IMAGE_URL)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CustomVisionPredictionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.classifyImage(PROJECT_ID, MODEL, "data", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    const client = new CustomVisionPredictionClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const https = new CustomVisionPredictionClient({ baseUrl: "https://example.test" });
    expect(() => https.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection in headers and prediction key", async () => {
    const { fetch } = mockFetch(() => json(PREDICTION));
    const headerClient = new CustomVisionPredictionClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(headerClient.classifyImage(PROJECT_ID, MODEL, "data")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const keyClient = new CustomVisionPredictionClient({ fetch, predictionKey: "a\r\nb" });
    await expect(keyClient.classifyImage(PROJECT_ID, MODEL, "data")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /{projectId}/classify/iterations/{publishedName}/image",
      "POST /{projectId}/classify/iterations/{publishedName}/image/nostore",
      "POST /{projectId}/classify/iterations/{publishedName}/url",
      "POST /{projectId}/classify/iterations/{publishedName}/url/nostore",
      "POST /{projectId}/detect/iterations/{publishedName}/image",
      "POST /{projectId}/detect/iterations/{publishedName}/image/nostore",
      "POST /{projectId}/detect/iterations/{publishedName}/url",
      "POST /{projectId}/detect/iterations/{publishedName}/url/nostore",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("classify_image handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const tools = createMcpTools(new CustomVisionPredictionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "classify_image");
    if (!tool) {
      throw new Error("classify_image tool missing");
    }
    const result = await tool.handler({ projectId: PROJECT_ID, publishedName: MODEL, imageData: "abc" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PREDICTION as never);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/customvision/v3.0/prediction/${PROJECT_ID}/classify/iterations/${MODEL}/image`
    );
  });

    test("detect_image_url handler validates input and forwards the url", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const server = createMcpServer(new CustomVisionPredictionClient({ fetch }));
    const invalid = await server.callTool("detect_image_url", { projectId: "not-a-uuid", imageUrl: IMAGE_URL });
    expect(invalid.isError).toBe(true);
    const invalidUrl = await server.callTool("detect_image_url", { projectId: PROJECT_ID, imageUrl: "not-a-url" });
    expect(invalidUrl.isError).toBe(true);
    const ok = await server.callTool("detect_image_url", { projectId: PROJECT_ID, publishedName: MODEL, imageUrl: IMAGE_URL });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ url: IMAGE_URL });
  });

  test("classify_image_url_no_store handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "ErrorPrediction", message: "boom" }, 500));
    const server = createMcpServer(new CustomVisionPredictionClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("classify_image_url_no_store", {
      projectId: PROJECT_ID,
      publishedName: MODEL,
      imageUrl: IMAGE_URL,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CustomVisionPredictionClient({ fetch: mockFetch(() => json(PREDICTION)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
