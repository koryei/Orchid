import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, VideoIntelligenceClient, VideoIntelligenceError, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): VideoIntelligenceClient {
  return new VideoIntelligenceClient({
    baseUrl: "https://videointelligence.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    apiKey: extra.apiKey,
  });
}

const OPERATION_NAME = "projects/p1/locations/us-east1/operations/987";

describe("VideoIntelligenceClient", () => {
  test("getOperation issues a bearer-authenticated GET and preserves resource-name slashes", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OPERATION_NAME, done: true }));
    const client = makeClient(fetch);
    const operation = await client.getOperation(OPERATION_NAME);
    expect(operation.name).toBe(OPERATION_NAME);
    expect(operation.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://videointelligence.googleapis.com/v1/operations/${OPERATION_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("deleteOperation tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteOperation(OPERATION_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://videointelligence.googleapis.com/v1/operations/${OPERATION_NAME}`);
  });

  test("cancelProjectOperation posts a JSON body and forwards system parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.cancelProjectOperation(OPERATION_NAME, {}, { prettyPrint: true, quotaUser: "tester" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://videointelligence.googleapis.com/v1/${OPERATION_NAME}:cancel?prettyPrint=true&quotaUser=tester`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("listOperations appends filter, pageSize and pageToken query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [], nextPageToken: "" }));
    const client = makeClient(fetch);
    const page = await client.listOperations("projects/p1/locations/us-east1", {
      filter: "done=true",
      pageSize: 25,
      pageToken: "cursor-1",
    });
    expect(page.operations).toEqual([]);
    expect(calls[0]?.url).toBe(
      "https://videointelligence.googleapis.com/v1/projects/p1/locations/us-east1/operations?filter=done%3Dtrue&pageSize=25&pageToken=cursor-1"
    );
  });

  test("annotateVideo posts the annotation request and returns the long-running operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OPERATION_NAME }));
    const client = makeClient(fetch);
    const operation = await client.annotateVideo({
      inputUri: "gs://bucket/video.mp4",
      features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
      videoContext: { segments: [{ startTimeOffset: "1s", endTimeOffset: "5s" }] },
    });
    expect(operation.name).toBe(OPERATION_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://videointelligence.googleapis.com/v1/videos:annotate");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      inputUri: "gs://bucket/video.mp4",
      features: ["LABEL_DETECTION", "SHOT_CHANGE_DETECTION"],
      videoContext: { segments: [{ startTimeOffset: "1s", endTimeOffset: "5s" }] },
    });
  });

  test("sends the configured API key as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { apiKey: "api-key-123" });
    await client.getProjectOperation(OPERATION_NAME);
    expect(calls[0]?.url).toContain("?key=api-key-123");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { name: OPERATION_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const operation = await client.getOperation(OPERATION_NAME);
    expect(operation.name).toBe(OPERATION_NAME);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "1" })
        : jsonResponse(200, { name: OPERATION_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const operation = await client.getOperation(OPERATION_NAME);
    expect(operation.name).toBe(OPERATION_NAME);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VideoIntelligenceError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Operation not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getOperation(OPERATION_NAME).catch((failure: unknown) => failure);
    expect(err instanceof VideoIntelligenceError).toBe(true);
    const apiError = err as VideoIntelligenceError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Operation not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new VideoIntelligenceClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOperation(OPERATION_NAME);
    await client.getOperation(OPERATION_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new VideoIntelligenceClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getOperation(OPERATION_NAME)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path segments while keeping resource-name separators", () => {
    const url = buildUrl(
      "https://videointelligence.googleapis.com",
      "/v1/{name}/operations",
      { name: "projects/p 1/locations/us-east1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://videointelligence.googleapis.com/v1/projects/p%201/locations/us-east1/operations?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://videointelligence.googleapis.com", "/v1/{name}", { name: "../admin" })).toThrow();
    expect(() => buildUrl("https://videointelligence.googleapis.com", "/v1/{name}", { name: "projects/./x" })).toThrow();
  });

  test("rejects pre-encoded escapes and control characters", () => {
    expect(() => buildUrl("https://videointelligence.googleapis.com", "/v1/{name}", { name: "projects%2Fp" })).toThrow();
    expect(() => buildUrl("https://videointelligence.googleapis.com", "/v1/{name}", { name: "a\nb" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/videos:annotate")).toThrow();
  });

  test("never emits raw CR/LF through query values", () => {
    const url = buildUrl(
      "https://videointelligence.googleapis.com",
      "/v1/videos:annotate",
      undefined,
      { fields: "a\r\nX-Injected: 1" }
    );
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_operation handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OPERATION_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_operation", { name: OPERATION_NAME }, client);
    expect(result).toEqual({ name: OPERATION_NAME });
    expect(calls[0]?.url).toBe(`https://videointelligence.googleapis.com/v1/operations/${OPERATION_NAME}`);
  });

  test("annotate_video handler validates and forwards the request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OPERATION_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "annotate_video",
      { body: { inputUri: "gs://bucket/v.mp4", features: ["PERSON_DETECTION"] } },
      client
    );
    expect(result).toEqual({ name: OPERATION_NAME });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ inputUri: "gs://bucket/v.mp4", features: ["PERSON_DETECTION"] });
  });

  test("list_operations handler maps query fields onto the SDK call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [{ name: OPERATION_NAME }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "list_operations",
      { name: "projects/p1/locations/us-east1", filter: "done=true", pageSize: 5 },
      client
    );
    expect(result).toEqual({ operations: [{ name: OPERATION_NAME }] });
    expect(calls[0]?.url).toBe(
      "https://videointelligence.googleapis.com/v1/projects/p1/locations/us-east1/operations?filter=done%3Dtrue&pageSize=5"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: OPERATION_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: OPERATION_NAME }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-videointelligence-v1-openapi", "test"))).toBe(
      true
    );
  });
});
