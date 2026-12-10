import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const PROJECT_ID = "64b822c5-8082-4b36-a426-27225f4aa18c";

const PREDICTION = {
  id: "951098b2-9b69-427b-bddb-d5cb618874e3",
  project: PROJECT_ID,
  iteration: "fe1e83c4-6f50-4899-9544-6bb08cf0e15a",
  created: "2017-12-19T14:21:41.6789561Z",
  predictions: [
    {
      probability: 0.05149666,
      tagId: "e31ff107-5505-4753-be42-b369b21b026c",
      tagName: "Hemlock",
      boundingBox: { left: 0.1, top: 0.2, width: 0.3, height: 0.4 },
    },
  ],
};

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
});

describe("OrchidClient", () => {
  test("predictImageUrl posts JSON to /{projectId}/url with the Prediction-Key header", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.predictImageUrl(PROJECT_ID, "https://example.test/cat.jpg", {
      iterationId: "iter-1",
      application: "orchid",
    });
    expect(result).toEqual(PREDICTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/customvision/v2.0/Prediction/${PROJECT_ID}/url`);
    expect(url.searchParams.get("iterationId")).toBe("iter-1");
    expect(url.searchParams.get("application")).toBe("orchid");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Prediction-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ url: "https://example.test/cat.jpg" });
  });

  test("predictImageUrlWithNoStore accepts an ImageUrl object and encodes the project id", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = createClient({ fetch, baseUrl: "https://example.test/api" });
    await client.predictImageUrlWithNoStore("a b/c", { url: "https://example.test/dog.jpg" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/a%20b%2Fc/url/nostore");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ url: "https://example.test/dog.jpg" });
  });

  test("predictImage sends multipart form data with an imageData part", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new OrchidClient({ fetch });
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const result = await client.predictImage(PROJECT_ID, bytes);
    expect(result.predictions[0]?.tagName).toBe("Hemlock");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("imageData")).toBeInstanceOf(Blob);
    expect((form.get("imageData") as Blob).size).toBe(4);
  });

  test("predictImageWithNoStore hits the nostore route and rejects empty project ids", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new OrchidClient({ fetch });
    await client.predictImageWithNoStore(PROJECT_ID, new Blob(["abc"]));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/image/nostore")).toBe(true);
    const emptyId = "";
    await expect(client.predictImage(emptyId, new Blob(["abc"]))).rejects.toThrow(
      "projectId is required"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PREDICTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.predictImageUrl(PROJECT_ID, "https://example.test/x.jpg")).resolves.toEqual(
      PREDICTION
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.predictImageUrl(PROJECT_ID, "https://example.test/x.jpg").catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.predictImageUrl(PROJECT_ID, "https://example.test/x.jpg")).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.predictImageUrl(PROJECT_ID, "https://example.test/x.jpg")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.predictImageUrl(PROJECT_ID, "https://example.test/x.jpg", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(PREDICTION));
    const injected = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.predictImageUrl(PROJECT_ID, "https://example.test/x.jpg")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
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
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "predict_image_url");
    if (!tool) {
      throw new Error("predict_image_url tool missing");
    }
    const result = await tool.handler({ projectId: PROJECT_ID, url: "https://example.test/cat.jpg" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PREDICTION);
    expect(calls).toHaveLength(1);
  });

  test("predict_image handler decodes base64 image data", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("predict_image", {
      projectId: PROJECT_ID,
      imageData: btoa("abcd"),
    });
    expect(result.isError).toBeUndefined();
    const form = calls[0]?.body as FormData;
    expect(await (form.get("imageData") as Blob).text()).toBe("abcd");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("predict_image_url", { projectId: PROJECT_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("predict_image_url_with_no_store", {
      projectId: PROJECT_ID,
      url: "https://example.test/cat.jpg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PREDICTION)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
