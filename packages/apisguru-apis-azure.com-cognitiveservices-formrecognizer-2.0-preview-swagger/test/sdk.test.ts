import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ModelInfo,
  type Models,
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

const MODEL_INFO: ModelInfo = {
  modelId: "f973e3c1-1148-43bb-bea8-49d0603ab3a8",
  status: "ready",
  createdDateTime: "2019-05-01T10:53:21Z",
  lastUpdatedDateTime: "2019-05-01T10:53:23Z",
};

const ANALYZE_RESULT = {
  status: "succeeded",
  createdDateTime: "2019-05-01T10:53:21Z",
  lastUpdatedDateTime: "2019-05-01T10:53:23Z",
  analyzeResult: {
    version: "v2.0",
    readResults: [{ page: 1, angle: 0, width: 8.5, height: 11, unit: "inch" }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /custom/models",
      "POST /custom/models",
      "DELETE /custom/models/{modelId}",
      "GET /custom/models/{modelId}",
      "POST /custom/models/{modelId}/analyze",
      "GET /custom/models/{modelId}/analyzeResults/{resultId}",
      "POST /layout/analyze",
      "GET /layout/analyzeResults/{resultId}",
      "POST /prebuilt/receipt/analyze",
      "GET /prebuilt/receipt/analyzeResults/{resultId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCustomModels sends the subscription key and op query", async () => {
    const payload: Models = {
      modelList: [MODEL_INFO],
      summary: { count: 1, limit: 5000, lastUpdatedDateTime: "2019-05-01T10:53:21Z" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listCustomModels({ op: "summary" });
    expect(result.modelList?.[0]?.modelId).toBe(MODEL_INFO.modelId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/formrecognizer/v2.0-preview/custom/models");
    expect(url.searchParams.get("op")).toBe("summary");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("trainCustomModelAsync posts JSON and returns the queued operation location", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 201,
          headers: {
            Location:
              "https://azure.local/formrecognizer/v2.0-preview/custom/models/f973e3c1-1148-43bb-bea8-49d0603ab3a8",
          },
        })
    );
    const client = createClient({ fetch });
    const queued = await client.trainCustomModelAsync({
      source: "/input/dataset",
      useLabelFile: true,
    });
    expect(queued.status).toBe(201);
    expect(queued.location).toContain("/custom/models/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      source: "/input/dataset",
      useLabelFile: true,
    });
  });

  test("getCustomModel encodes the model id and forwards includeKeys", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ modelInfo: MODEL_INFO, keys: { clusters: { "0": ["Invoice"] } } })
    );
    const client = new OrchidClient({ fetch });
    const model = await client.getCustomModel("f973e3c1-1148-43bb-bea8-49d0603ab3a8", {
      includeKeys: true,
    });
    expect(model.keys?.clusters["0"]).toEqual(["Invoice"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/formrecognizer/v2.0-preview/custom/models/f973e3c1-1148-43bb-bea8-49d0603ab3a8"
    );
    expect(url.searchParams.get("includeKeys")).toBe("true");
  });

  test("deleteCustomModel resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCustomModel("model-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/custom/models/model-1");
  });

  test("analyzeWithCustomModel streams binary content and reports Operation-Location", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "Operation-Location": "https://azure.local/op/1" },
        })
    );
    const client = new OrchidClient({ fetch });
    const queued = await client.analyzeWithCustomModel(
      "model-1",
      { contentType: "application/pdf", data: new Uint8Array([37, 80, 68, 70]) },
      { includeTextDetails: true }
    );
    expect(queued.operationLocation).toBe("https://azure.local/op/1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/pdf");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toEndWith("/custom/models/model-1/analyze");
    expect(url.searchParams.get("includeTextDetails")).toBe("true");
  });

  test("analyzeLayoutAsync sends a JSON source body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.analyzeLayoutAsync({
      contentType: "application/json",
      source: "https://blob/input.pdf",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(String(calls[0]?.body)).toBe('{"source":"https://blob/input.pdf"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/layout/analyze");
  });

  test("getAnalyzeFormResult decodes the operation result and encodes ids", async () => {
    const { fetch, calls } = mockFetch(() => json(ANALYZE_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.getAnalyzeFormResult("model/1", "result 1");
    expect(result.status).toBe("succeeded");
    expect(result.analyzeResult?.readResults).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith(
      "/custom/models/model%2F1/analyzeResults/result%201"
    );
  });

  test("analyzeReceiptAsync and getAnalyzeReceiptResult round-trip", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/analyze") ? new Response(null, { status: 202 }) : json(ANALYZE_RESULT)
    );
    const client = new OrchidClient({ fetch });
    await client.analyzeReceiptAsync({ contentType: "image/png", data: new Uint8Array([1, 2]) });
    const result = await client.getAnalyzeReceiptResult("result-2");
    expect(result.status).toBe("succeeded");
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/prebuilt/receipt/analyze");
    expect(new URL(calls[1]?.url ?? "").pathname).toEndWith(
      "/prebuilt/receipt/analyzeResults/result-2"
    );
  });

  test("getAnalyzeLayoutResult hits the layout result path", async () => {
    const { fetch, calls } = mockFetch(() => json(ANALYZE_RESULT));
    const client = new OrchidClient({ fetch });
    await client.getAnalyzeLayoutResult("result-3");
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/layout/analyzeResults/result-3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "429", message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({})
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCustomModels()).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the error envelope after exhausting retries", async () => {
    const errorBody = { error: { code: "F401", message: "invalid key" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCustomModels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "401", message: "bad key" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCustomModels()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCustomModels()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCustomModels({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/custom/models")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://azure.local/formrecognizer/v2.0-preview" });
    expect(ok.buildUrl("/custom/models").origin).toBe("https://azure.local");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.listCustomModels()).rejects.toThrow("CRLF");
  });
});

describe("OrchidClient resilience", () => {
  test("retries transient network failures before succeeding", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      calls.push(String(input));
      if (calls.length === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ modelList: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCustomModels()).resolves.toEqual({ modelList: [] });
    expect(calls).toHaveLength(2);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_custom_models handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ modelList: [MODEL_INFO] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_custom_models");
    if (!tool) {
      throw new Error("list_custom_models tool missing");
    }
    const result = await tool.handler({ op: "full" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").modelList[0].modelId).toBe(
      MODEL_INFO.modelId
    );
  });

  test("get_custom_model handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_custom_model", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_custom_model", { modelId: "model-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("analyze_layout handler decodes base64 payloads and summarizes the queue", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "Operation-Location": "https://azure.local/op/9" },
        })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("analyze_layout", {
      contentType: "image/png",
      dataBase64: btoa("PNG"),
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.status).toBe(202);
    expect(parsed.operationLocation).toBe("https://azure.local/op/9");
    expect(calls[0]?.headers.get("Content-Type")).toBe("image/png");
  });

  test("get_analyze_receipt_result handler returns a summarized result", async () => {
    const { fetch } = mockFetch(() => json(ANALYZE_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_analyze_receipt_result");
    if (!tool) {
      throw new Error("get_analyze_receipt_result tool missing");
    }
    const result = await tool.handler({ resultId: "result-1" });
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.status).toBe("succeeded");
    expect(parsed.version).toBe("v2.0");
    expect(parsed.pages).toBe(1);
  });

  test("delete_custom_model handler reports deletion", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_custom_model", { modelId: "model-1" });
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
