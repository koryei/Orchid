import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DocumentAiClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const OPERATION = { name: "projects/p/locations/us/operations/123", done: true };
const PROCESSOR = { name: "projects/p/locations/us/processors/x", type: "OCR_PROCESSOR" };
const PROCESSOR_NAME = "projects/p/locations/us/processors/x";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("POST /v1/{name}:process");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{parent}/processors");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("documentai."))).toBe(true);
  });
});

describe("DocumentAiClient", () => {
  test("processDocument posts the JSON body to the :process endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ document: { text: "hello" } }));
    const client = new DocumentAiClient({ fetch, accessToken: "token-1" });
    const result = await client.processDocument(PROCESSOR_NAME, {
      rawDocument: { content: "aGVsbG8=", mimeType: "application/pdf" },
    });
    expect(result.document?.text).toBe("hello");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://documentai.googleapis.com/v1/projects/p/locations/us/processors/x:process"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      rawDocument: { content: "aGVsbG8=", mimeType: "application/pdf" },
    });
  });

  test("listProcessors and listProcessorVersions forward pagination query params", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/processors")
        ? json({ processors: [PROCESSOR], nextPageToken: "n1" })
        : json({ processorVersions: [{ name: `${PROCESSOR_NAME}/processorVersions/v1` }] })
    );
    const client = createClient({ fetch });
    const processors = await client.listProcessors("projects/p/locations/us", {
      pageSize: 10,
      pageToken: "t1",
    });
    expect(processors.processors?.[0]?.type).toBe("OCR_PROCESSOR");
    expect(processors.nextPageToken).toBe("n1");
    const versions = await client.listProcessorVersions(PROCESSOR_NAME);
    expect(versions.processorVersions).toHaveLength(1);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/v1/projects/p/locations/us/processors");
    expect(first.searchParams.get("pageSize")).toBe("10");
    expect(first.searchParams.get("pageToken")).toBe("t1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/us/processors/x/processorVersions"
    );
  });

  test("deleteProcessorVersion uses DELETE and custom actions use POST", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new DocumentAiClient({ fetch });
    await client.deleteProcessorVersion(PROCESSOR_NAME);
    await client.deployProcessorVersion(PROCESSOR_NAME);
    await client.enableProcessor(PROCESSOR_NAME);
    await client.disableProcessor(PROCESSOR_NAME);
    await client.undeployProcessorVersion(PROCESSOR_NAME);
    await client.batchProcess(PROCESSOR_NAME, { skipHumanReview: true });
    await client.trainProcessorVersion(PROCESSOR_NAME, {});
    await client.evaluateProcessorVersion(PROCESSOR_NAME, {});
    await client.setDefaultProcessorVersion(PROCESSOR_NAME, {
      defaultProcessorVersion: `${PROCESSOR_NAME}/processorVersions/v1`,
    });
    await client.reviewDocument(`${PROCESSOR_NAME}/humanReviewConfig`, { priority: "URGENT" });
    expect(calls.map((call) => call.method)).toEqual([
      "DELETE",
      "POST",
      "POST",
      "POST",
      "POST",
      "POST",
      "POST",
      "POST",
      "POST",
      "POST",
    ]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/us/processors/x");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/us/processors/x:deploy"
    );
    expect(new URL(calls[5]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/us/processors/x:batchProcess"
    );
    expect(new URL(calls[6]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/us/processors/x/processorVersions:train"
    );
    expect(new URL(calls[9]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/us/processors/x/humanReviewConfig:reviewDocument"
    );
  });

  test("getOperation, listLocations and cancelOperation share the {name} path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/locations")
        ? json({ locations: [{ locationId: "us" }] })
        : json(OPERATION)
    );
    const client = new DocumentAiClient({ fetch });
    const operation = await client.getOperation("projects/p/operations/1", { filter: "done=true" });
    expect(operation.done).toBe(true);
    const locations = await client.listLocations("projects/p", { pageSize: 5 });
    expect(locations.locations?.[0]?.locationId).toBe("us");
    await client.cancelOperation("projects/p/operations/1");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/projects/p/operations/1",
      "/v1/projects/p/locations",
      "/v1/projects/p/operations/1:cancel",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("done=true");
  });

  test("createProcessor posts the processor body to the collection", async () => {
    const { fetch, calls } = mockFetch(() => json(PROCESSOR));
    const client = new DocumentAiClient({ fetch, baseUrl: "https://example.test/api" });
    const created = await client.createProcessor("projects/p/locations/eu", {
      displayName: "ocr",
      type: "OCR_PROCESSOR",
    });
    expect(created.name).toBe(PROCESSOR_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/projects/p/locations/eu/processors");
    expect(calls[0]?.body).toBe(JSON.stringify({ displayName: "ocr", type: "OCR_PROCESSOR" }));
  });

  test("resolves a dynamic access token provider before every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    let issued = 0;
    const client = new DocumentAiClient({
      fetch,
      getAccessToken: () => {
        issued += 1;
        return `dynamic-${issued}`;
      },
    });
    await client.fetchProcessorTypes("projects/p/locations/us");
    await client.fetchProcessorTypes("projects/p/locations/us");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer dynamic-2");
  });

  test("rejects path parameters with traversal segments", async () => {
    const client = new DocumentAiClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.deleteProcessorVersion("../secret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(
      client.deleteProcessorVersion("projects/p/locations/us/processors/../../x")
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(() =>
      new DocumentAiClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "a" })
    ).toThrow("Unsupported protocol");
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate" }, 429, { "Retry-After": "0" }) : json(OPERATION)
    );
    const client = new DocumentAiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getOperation("projects/p/operations/1");
    expect(result.name).toBe(OPERATION.name);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DocumentAiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProcessors("projects/p/locations/us").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new DocumentAiClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/p/operations/9")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new DocumentAiClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listProcessors("projects/p/locations/us")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers, rejects CRLF injection and honours abort signals", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new DocumentAiClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.listProcessors("projects/p/locations/us", { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new DocumentAiClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listProcessors("projects/p/locations/us")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("process_document handler executes the SDK call and returns text", async () => {
    const { fetch, calls } = mockFetch(() => json({ document: { text: "parsed" } }));
    const tools = createMcpTools(new DocumentAiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "process_document");
    if (!tool) {
      throw new Error("process_document tool missing");
    }
    const result = await tool.handler({
      name: PROCESSOR_NAME,
      body: { rawDocument: { content: "aGVsbG8=" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"document\":{\"text\":\"parsed\"}}");
    expect(calls[0]?.method).toBe("POST");
  });

  test("validates input before calling the API and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new DocumentAiClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("delete_processor_version", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("delete_processor_version", { name: "../secret" });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("delete_processor_version", { name: PROCESSOR_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new DocumentAiClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-documentai-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
