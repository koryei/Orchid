import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, VisionClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1p1beta1/files:annotate",
      "POST /v1p1beta1/files:asyncBatchAnnotate",
      "POST /v1p1beta1/images:annotate",
      "POST /v1p1beta1/images:asyncBatchAnnotate",
      "POST /v1p1beta1/{parent}/files:annotate",
      "POST /v1p1beta1/{parent}/files:asyncBatchAnnotate",
      "POST /v1p1beta1/{parent}/images:annotate",
      "POST /v1p1beta1/{parent}/images:asyncBatchAnnotate",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VisionClient", () => {
  test("annotateImages posts JSON to the images endpoint", async () => {
    const payload = { responses: [{ labelAnnotations: [{ description: "cat", score: 0.9 }] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VisionClient({ fetch, apiKey: "test-key" });
    const result = await client.annotateImages({
      requests: [{ image: { content: "aGVsbG8=" }, features: [{ type: "LABEL_DETECTION", maxResults: 3 }] }],
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vision.googleapis.com/v1p1beta1/images:annotate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("test-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requests: [{ image: { content: "aGVsbG8=" }, features: [{ type: "LABEL_DETECTION", maxResults: 3 }] }],
    });
  });

  describe("query parameters", () => {
    test("forwards the documented Google common parameters", async () => {
      const { fetch, calls } = mockFetch(() => json({ responses: [] }));
      const client = createClient({ fetch, accessToken: "oauth-token" });
      await client.annotateFiles(
        { requests: [{ inputConfig: { mimeType: "application/pdf" } }] },
        {
          xgafv: "2",
          alt: "json",
          callback: "cb",
          fields: "responses",
          key: "k",
          oauthToken: "ot",
          prettyPrint: true,
          quotaUser: "qu",
          uploadProtocol: "raw",
          uploadType: "media",
        }
      );
      const url = new URL(calls[0]?.url ?? "");
      expect(url.pathname).toBe("/v1p1beta1/files:annotate");
      expect(url.searchParams.get("$.xgafv")).toBe("2");
      expect(url.searchParams.get("alt")).toBe("json");
      expect(url.searchParams.get("callback")).toBe("cb");
      expect(url.searchParams.get("fields")).toBe("responses");
      expect(url.searchParams.get("key")).toBe("k");
      expect(url.searchParams.get("oauth_token")).toBe("ot");
      expect(url.searchParams.get("prettyPrint")).toBe("true");
      expect(url.searchParams.get("quotaUser")).toBe("qu");
      expect(url.searchParams.get("upload_protocol")).toBe("raw");
      expect(url.searchParams.get("uploadType")).toBe("media");
      expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    });

    test("omits undefined and empty query parameters", async () => {
      const { fetch, calls } = mockFetch(() => json({ responses: [] }));
      const client = new VisionClient({ fetch });
      await client.annotateImages({ requests: [] }, { callback: "", key: undefined });
      const url = new URL(calls[0]?.url ?? "");
      expect([...url.searchParams.keys()]).toEqual([]);
    });
  });

  test("project-scoped calls encode the parent path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [] }));
    const client = new VisionClient({ fetch, baseUrl: "https://example.test/" });
    await client.annotateProjectImages(
      "projects/project-A/locations/eu",
      { requests: [] },
      { prettyPrint: false }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1p1beta1/projects%2Fproject-A%2Flocations%2Feu/images:annotate");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("async endpoints return a long-running Operation", async () => {
    const operation = { name: "operations/abc", done: false, metadata: { state: "RUNNING" } };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new VisionClient({ fetch });
    const images = await client.asyncBatchAnnotateImages({
      requests: [],
      outputConfig: { gcsDestination: { uri: "gs://bucket/out/" }, batchSize: 20 },
    });
    const files = await client.asyncBatchAnnotateFiles({ requests: [] });
    const projectImages = await client.asyncBatchAnnotateProjectImages("projects/p/locations/us", {
      requests: [],
    });
    const projectFiles = await client.asyncBatchAnnotateProjectFiles("projects/p/locations/us", {
      requests: [],
    });
    expect(images.name).toBe("operations/abc");
    expect(files.done).toBe(false);
    expect(projectImages.metadata).toEqual({ state: "RUNNING" });
    expect(projectFiles.name).toBe("operations/abc");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1p1beta1/images:asyncBatchAnnotate",
      "/v1p1beta1/files:asyncBatchAnnotate",
      "/v1p1beta1/projects%2Fp%2Flocations%2Fus/images:asyncBatchAnnotate",
      "/v1p1beta1/projects%2Fp%2Flocations%2Fus/files:asyncBatchAnnotate",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ responses: [] })
    );
    const client = new VisionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.annotateImages({ requests: [] })).resolves.toEqual({ responses: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new VisionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.annotateImages({ requests: [] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400, message: "bad" } }, 400));
    const client = new VisionClient({ fetch, maxRetries: 3 });
    await expect(client.annotateFiles({ requests: [] })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VisionClient({ fetch, maxRetries: 0 });
    await expect(client.annotateImages({ requests: [] })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VisionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.annotateImages({ requests: [] }, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new VisionClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1p1beta1/images:annotate")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ responses: [] }));
    const client = new VisionClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.annotateImages({ requests: [] })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vision_images_annotate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ text: "hello" }] }));
    const tools = createMcpTools(new VisionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vision_images_annotate");
    if (!tool) {
      throw new Error("vision_images_annotate tool missing");
    }
    const result = await tool.handler({ requests: [{ features: [{ type: "TEXT_DETECTION" }] }] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"responses":[{"text":"hello"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1p1beta1/images:annotate");
  });

  test("project tool validates input and forwards the parent path", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [] }));
    const server = createMcpServer(new VisionClient({ fetch }));
    const invalid = await server.callTool("vision_projects_locations_files_annotate", { parent: 5 });
    expect(invalid.isError).toBe(true);
    const missingParent = await server.callTool("vision_projects_locations_files_annotate", {});
    expect(missingParent.isError).toBe(true);
    const ok = await server.callTool("vision_projects_locations_files_annotate", {
      parent: "projects/p/locations/us",
      requests: [],
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/projects%2Fp%2Flocations%2Fus/files:annotate");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new VisionClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("vision_images_async_batch_annotate", { requests: [] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new VisionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
