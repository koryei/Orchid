import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ModelsResult,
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

const MODEL_ID = "ad1901b6-ddaa-4249-8938-3f03f65cc893";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Form Recognizer spec", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /custom/models",
      "DELETE /custom/models/{id}",
      "GET /custom/models/{id}",
      "POST /custom/models/{id}/analyze",
      "GET /custom/models/{id}/keys",
      "POST /custom/train",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("getCustomModels sends the subscription key header and decodes models", async () => {
    const payload: ModelsResult = { models: [{ modelId: MODEL_ID, status: "ready" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionKey: "secret-key" });
    const result = await client.getCustomModels();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure.local/custom/models");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCustomModel interpolates and encodes the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ modelId: MODEL_ID, status: "created" }));
    const client = createClient({
      fetch,
      baseUrl: "https://westus2.api.cognitive.microsoft.com/formrecognizer/v1.0-preview/",
    });
    const model = await client.getCustomModel(MODEL_ID);
    expect(model.modelId).toBe(MODEL_ID);
    expect(calls[0]?.url).toBe(
      `https://westus2.api.cognitive.microsoft.com/formrecognizer/v1.0-preview/custom/models/${MODEL_ID}`
    );
  });

  test("deleteCustomModel tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCustomModel(MODEL_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://azure.local/custom/models/${MODEL_ID}`);
  });

  test("getExtractedKeys returns the cluster mapping", async () => {
    const payload = { clusters: { "0": ["Invoice", "123112313"] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const keys = await client.getExtractedKeys(MODEL_ID);
    expect(keys.clusters?.["0"]).toEqual(["Invoice", "123112313"]);
    expect(calls[0]?.url).toBe(`https://azure.local/custom/models/${MODEL_ID}/keys`);
  });

  test("analyzeWithCustomModel posts multipart form data with the keys filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "success", pages: [] }));
    const client = new OrchidClient({ fetch });
    const blob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const result = await client.analyzeWithCustomModel(MODEL_ID, {
      formStream: blob,
      keys: ["Invoice", "Date"],
    });
    expect(result.status).toBe("success");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/custom/models/${MODEL_ID}/analyze`);
    expect(url.searchParams.get("keys")).toBe("Invoice,Date");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("form_stream") instanceof Blob).toBe(true);
  });

  test("trainCustomModel posts the JSON training request", async () => {
    const { fetch, calls } = mockFetch(() => json({ modelId: MODEL_ID, errors: [], trainingDocuments: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.trainCustomModel({
      source: "/input/contosodataset",
      sourceFilter: { includeSubFolders: true, prefix: "sub" },
    });
    expect(result.modelId).toBe(MODEL_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      source: "/input/contosodataset",
      sourceFilter: { includeSubFolders: true, prefix: "sub" },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ models: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCustomModels()).resolves.toEqual({ models: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCustomModels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCustomModel(MODEL_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCustomModels()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCustomModels({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols before any request", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/custom/models")).toThrow("Unsupported protocol");
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getCustomModel("")).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getCustomModels()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /custom/models",
      "GET /custom/models/{id}",
      "DELETE /custom/models/{id}",
      "GET /custom/models/{id}/keys",
      "POST /custom/models/{id}/analyze",
      "POST /custom/train",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_custom_models handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ models: [{ modelId: MODEL_ID }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_custom_models");
    if (!tool) {
      throw new Error("get_custom_models tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"models":[{"modelId":"${MODEL_ID}"}]}`);
  });

  test("train_custom_model validates input and forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ modelId: MODEL_ID }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("train_custom_model", { source: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("train_custom_model", {
      source: "/input/data",
      sourceFilter: { prefix: "a" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      source: "/input/data",
      sourceFilter: { prefix: "a" },
    });
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_custom_model", { id: MODEL_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_custom_model returns a confirmation message", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_custom_model", { id: MODEL_ID });
    expect(result.content[0]?.text).toBe(`Model ${MODEL_ID} deleted`);
  });

  test("analyze_with_custom_model requires a Blob form stream", async () => {
    const { fetch } = mockFetch(() => json({ status: "success" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("analyze_with_custom_model", {
      id: MODEL_ID,
      formStream: "not-a-blob",
    });
    expect(invalid.isError).toBe(true);
    const blob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const ok = await server.callTool("analyze_with_custom_model", { id: MODEL_ID, formStream: blob });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
