import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1p2beta1/files:annotate",
      "POST /v1p2beta1/files:asyncBatchAnnotate",
      "POST /v1p2beta1/images:annotate",
      "POST /v1p2beta1/images:asyncBatchAnnotate",
      "POST /v1p2beta1/{parent}/files:annotate",
      "POST /v1p2beta1/{parent}/files:asyncBatchAnnotate",
      "POST /v1p2beta1/{parent}/images:annotate",
      "POST /v1p2beta1/{parent}/images:asyncBatchAnnotate",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("vision."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("annotateImages posts JSON to /v1p2beta1/images:annotate", async () => {
    const response = { responses: [{ labelAnnotations: [{ description: "cat", score: 0.9 }] }] };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch, apiKey: "k-123" });
    const result = await client.annotateImages({
      requests: [{ features: [{ type: "LABEL_DETECTION", maxResults: 1 }], image: { content: "AAAA" } }],
    });
    expect(result).toEqual(response);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vision.googleapis.com");
    expect(url.pathname).toBe("/v1p2beta1/images:annotate");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requests: [{ features: [{ type: "LABEL_DETECTION", maxResults: 1 }], image: { content: "AAAA" } }],
    });
  });

  test("annotateFiles forwards global query parameters and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ totalPages: 3 }] }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.annotateFiles(
      { requests: [{ inputConfig: { gcsSource: { uri: "gs://b/f.pdf" } }, pages: [1, 2] }] },
      { global: { prettyPrint: true, alt: "json", quotaUser: "q-1" } }
    );
    expect(result.responses?.[0]?.totalPages).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p2beta1/files:annotate");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("q-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("project-scoped file annotation encodes the parent path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.annotateProjectFiles("projects/project-A/locations/eu", {});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p2beta1/projects/project-A/locations/eu/files:annotate");
  });

  test("async image annotation returns the long-running Operation", async () => {
    const operation = { name: "operations/123", done: false, metadata: { state: "RUNNING" } };
    const { fetch } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch });
    const result = await client.asyncBatchAnnotateImages({
      outputConfig: { gcsDestination: { uri: "gs://out/" }, batchSize: 20 },
      requests: [{ features: [{ type: "TEXT_DETECTION" }] }],
    });
    expect(result.name).toBe("operations/123");
    expect(result.done).toBe(false);
  });

  test("project-scoped async file annotation reaches the async endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9" }));
    const client = new OrchidClient({ fetch });
    const result = await client.asyncBatchAnnotateProjectFiles("projects/p/locations/us", {});
    expect(result.name).toBe("operations/9");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1p2beta1/projects/p/locations/us/files:asyncBatchAnnotate"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ responses: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.annotateImages({})).resolves.toEqual({ responses: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.annotateFiles({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.annotateImages({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.annotateFiles({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.annotateImages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, missing params and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1p2beta1/images:annotate")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.annotateProjectFiles("projects/../secret", {})).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => safe.annotateProjectFiles("", {})).toThrow("Missing path parameter: parent");
  });

  test("sanitizes CRLF in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.annotateImages({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1p2beta1/files:annotate",
      "POST /v1p2beta1/files:asyncBatchAnnotate",
      "POST /v1p2beta1/images:annotate",
      "POST /v1p2beta1/images:asyncBatchAnnotate",
      "POST /v1p2beta1/{parent}/files:annotate",
      "POST /v1p2beta1/{parent}/files:asyncBatchAnnotate",
      "POST /v1p2beta1/{parent}/images:annotate",
      "POST /v1p2beta1/{parent}/images:asyncBatchAnnotate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("images annotate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ textAnnotations: [{ description: "hi" }] }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vision_images_annotate");
    if (!tool) {
      throw new Error("vision_images_annotate tool missing");
    }
    const result = await tool.handler({ requests: [{ features: [{ type: "TEXT_DETECTION" }] }] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"responses":[{"textAnnotations":[{"description":"hi"}]}]}');
    expect(calls).toHaveLength(1);
  });

  test("project-scoped tool requires parent and builds the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ outputConfig: { batchSize: 10 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("vision_projects_locations_images_async_batch_annotate", {});
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("vision_projects_locations_images_async_batch_annotate", {
      parent: "projects/p/locations/us",
      body: { outputConfig: { batchSize: 10 } },
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1p2beta1/projects/p/locations/us/images:asyncBatchAnnotate"
    );
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("vision_files_async_batch_annotate", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
