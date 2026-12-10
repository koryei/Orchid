import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PredictionClient,
  SDK_ENDPOINTS,
  createClient,
  isUuid,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const PROJECT_ID = "64b822c5-8082-4b36-a426-27225f4aa18c";
const ITERATION_ID = "fe1e83c4-6f50-4899-9544-6bb08cf0e15a";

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

const PREDICTION = {
  Created: "2017-12-19T14:21:41.6789561Z",
  Id: "951098b2-9b69-427b-bddb-d5cb618874e3",
  Iteration: ITERATION_ID,
  Predictions: [
    { Probability: 0.05149666, Tag: "Hemlock", TagId: "e31ff107-5505-4753-be42-b369b21b026c" },
    { Probability: 0.000193528482, Tag: "Japanese Cherry", TagId: "349d72ac-0948-4d51-b1e4-c14a1f9b848a" },
  ],
  Project: PROJECT_ID,
};

const IMAGE_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /{projectId}/image",
      "POST /{projectId}/image/nostore",
      "POST /{projectId}/url",
      "POST /{projectId}/url/nostore",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("isUuid only accepts canonical UUIDs", () => {
    expect(isUuid(PROJECT_ID)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});

describe("PredictionClient", () => {
  test("predictImage posts multipart image data with the Prediction-Key header", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new PredictionClient({ fetch, apiKey: "secret-key" });
    const result = await client.predictImage({
      projectId: PROJECT_ID,
      imageData: IMAGE_BYTES,
      iterationId: ITERATION_ID,
      application: "orchid-cli",
    });

    expect(result.Predictions?.[0]?.Tag).toBe("Hemlock");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Prediction-Key")).toBe("secret-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.body instanceof FormData).toBe(true);
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/customvision/v1.1/Prediction/${PROJECT_ID}/image`);
    expect(url.searchParams.get("iterationId")).toBe(ITERATION_ID);
    expect(url.searchParams.get("application")).toBe("orchid-cli");
  });

  test("predictImageWithNoStore targets the nostore route and accepts a Blob", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = createClient({ fetch, apiKey: "k" });
    await client.predictImageWithNoStore({
      projectId: PROJECT_ID,
      imageData: new Blob([IMAGE_BYTES], { type: "image/png" }),
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/${PROJECT_ID}/image/nostore`)).toBe(true);
    expect(url.searchParams.has("iterationId")).toBe(false);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("predictImageUrl sends a JSON body with the image Url", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new PredictionClient({ fetch, apiKey: "k" });
    const result = await client.predictImageUrl({
      projectId: PROJECT_ID,
      url: "https://example.com/cat.jpg",
    });
    expect(result.Project).toBe(PROJECT_ID);
    const call = calls[0];
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual({ Url: "https://example.com/cat.jpg" });
    expect(new URL(call?.url ?? "").pathname.endsWith(`/${PROJECT_ID}/url`)).toBe(true);
  });

  test("predictImageUrlWithNoStore honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new PredictionClient({
      fetch,
      apiKey: "k",
      baseUrl: "https://example.test/customvision/v1.1/Prediction/",
    });
    await client.predictImageUrlWithNoStore({
      projectId: PROJECT_ID,
      url: "https://example.com/dog.png",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/customvision/v1.1/Prediction/${PROJECT_ID}/url/nostore`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PREDICTION)
    );
    const client = new PredictionClient({ fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.predictImageUrl({ projectId: PROJECT_ID, url: "https://example.com/a.png" })
    ).resolves.toHaveProperty("Project", PROJECT_ID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new PredictionClient({ fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .predictImage({ projectId: PROJECT_ID, imageData: IMAGE_BYTES })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const client = new PredictionClient({ fetch, apiKey: "k", maxRetries: 3 });
    await expect(
      client.predictImageUrl({ projectId: PROJECT_ID, url: "https://example.com/a.png" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PredictionClient({ fetch, apiKey: "k", maxRetries: 0 });
    await expect(
      client.predictImageUrl({ projectId: PROJECT_ID, url: "https://example.com/a.png" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("requires a Prediction-Key", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new PredictionClient({ fetch });
    await expect(
      client.predictImageUrl({ projectId: PROJECT_ID, url: "https://example.com/a.png" })
    ).rejects.toThrow("Prediction-Key is required");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in projectId", () => {
    const client = new PredictionClient({ apiKey: "k" });
    expect(() => client.buildUrl("/{projectId}/url", { projectId: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/{projectId}/url", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new PredictionClient({ apiKey: "k", baseUrl: "ftp://example.test/api" });
    expect(() => client.buildUrl("/{projectId}/url", { projectId: PROJECT_ID })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection in the api key", async () => {
    const { fetch } = mockFetch(() => json(PREDICTION));
    const client = new PredictionClient({ fetch, apiKey: "a\r\nb" });
    await expect(
      client.predictImageUrl({ projectId: PROJECT_ID, url: "https://example.com/a.png" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PredictionClient({ fetch: fetchImpl, apiKey: "k", maxRetries: 0 });
    await expect(
      client.predictImageUrl(
        { projectId: PROJECT_ID, url: "https://example.com/a.png" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /{projectId}/image",
      "POST /{projectId}/image/nostore",
      "POST /{projectId}/url",
      "POST /{projectId}/url/nostore",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("predict_image_url handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const tools = createMcpTools(new PredictionClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "predict_image_url");
    if (!tool) {
      throw new Error("predict_image_url tool missing");
    }
    const result = await tool.handler({
      projectId: PROJECT_ID,
      url: "https://example.com/cat.jpg",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toHaveProperty("Project", PROJECT_ID);
    expect(calls).toHaveLength(1);
  });

  test("predict_image handler validates a UUID project id and image bytes", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const server = createMcpServer(new PredictionClient({ fetch, apiKey: "k" }));
    const invalid = await server.callTool("predict_image", {
      projectId: "nope",
      imageData: IMAGE_BYTES,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("predict_image", {
      projectId: PROJECT_ID,
      imageData: IMAGE_BYTES,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("predict_image_url_with_no_store handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new PredictionClient({ fetch, apiKey: "k", maxRetries: 0 }));
    const failure = await server.callTool("predict_image_url_with_no_store", {
      projectId: PROJECT_ID,
      url: "https://example.com/a.png",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new PredictionClient({ fetch: mockFetch(() => json(PREDICTION)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
