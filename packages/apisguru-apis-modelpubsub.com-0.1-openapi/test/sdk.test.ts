import { describe, expect, test } from "bun:test";
import { ApiError, ModelPubSubClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  TagImageInput,
  TagImageRawInput,
  createTagImageRawTool,
  createTagImageTool,
  findTool,
  listToolNames,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SAMPLE = {
  error_code: 0,
  predictions: {
    "1girl": 0.92,
    "artificial-images": 0.99,
    solo: 0.86,
    swimsuit: 0.82,
    unsafe: 1,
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

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /api-v1.0/SafeUnsafeImageWithTags", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/api-v1.0/SafeUnsafeImageWithTags");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "POST" && entry.path === "/api-v1.0/SafeUnsafeImageWithTags"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("tag_image")?.path).toBe("/api-v1.0/SafeUnsafeImageWithTags");
    expect(findTool("tag_image_raw")?.method).toBe("POST");
    expect(listToolNames()).toEqual(["tag_image", "tag_image_raw"]);
  });
});

describe("ModelPubSubClient", () => {
  test("posts the JSON body to the documented path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.tagImage({ apiKey: "secret-key", base64Image: "aGVsbG8=" });

    expect(result.error_code).toBe(0);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://modelpubsub.com");
    expect(url.pathname).toBe("/api-v1.0/SafeUnsafeImageWithTags");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      base64_image: "aGVsbG8=",
      api_key: "secret-key",
    });
  });

  test("parses the full predictions payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new ModelPubSubClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.tagImage({ base64Image: "aGVsbG8=" });

    expect(result.predictions?.unsafe).toBe(1);
    expect(result.predictions?.solo).toBe(0.86);
    expect(result.predictions?.["artificial-images"]).toBe(0.99);
    expect(mock.calls[0]?.url).toBe("https://example.test/api-v1.0/SafeUnsafeImageWithTags");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ base64_image: "aGVsbG8=" });
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.tagImage({ base64Image: "aGVsbG8=" });

    expect(result.error_code).toBe(0);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.tagImage({ base64Image: "aGVsbG8=" });

    expect(result.predictions?.swimsuit).toBe(0.82);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.tagImage({ base64Image: "aGVsbG8=" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.tagImage({ base64Image: "aGVsbG8=" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing image before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.tagImage({ base64Image: "" })).rejects.toThrow("base64Image is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.tagImage({ base64Image: "aGVsbG8=" })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("tag_image handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createTagImageTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ base64Image: "aGVsbG8=", apiKey: "k" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.error_code).toBe(0);
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").api_key).toBe("k");
  });

  test("tag_image_raw handler passes the explicit request body through", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createTagImageRawTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ base64_image: "aGVsbG8=", api_key: "k" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.predictions?.["1girl"]).toBe(0.92);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      base64_image: "aGVsbG8=",
      api_key: "k",
    });
  });

  test("schemas reject empty and unknown properties", () => {
    expect(TagImageInput.safeParse({ base64Image: "" }).success).toBe(false);
    expect(TagImageInput.safeParse({ base64Image: "aGVsbG8=", unexpected: true }).success).toBe(false);
    expect(TagImageRawInput.safeParse({ base64_image: "aGVsbG8=", extra: 1 }).success).toBe(false);
    expect(TagImageRawInput.safeParse({}).success).toBe(true);
  });
});
