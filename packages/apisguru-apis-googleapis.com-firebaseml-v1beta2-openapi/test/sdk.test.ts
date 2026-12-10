import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FirebaseMlClient,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const sampleModel = {
  name: "projects/demo/models/m1",
  displayName: "my_model",
  tags: ["abc"],
  state: { published: true },
  tfliteModel: { gcsTfliteUri: "gs://bucket/model.tflite", sizeBytes: "1024" },
  createTime: "2024-01-01T00:00:00.000000Z",
};

const sampleOperation = {
  name: "projects/demo/operations/op1",
  done: true,
  response: { "@type": "type.googleapis.com/google.firebaseml.v1beta2.Model" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1beta2/{name}",
      "GET /v1beta2/{name}",
      "PATCH /v1beta2/{name}",
      "GET /v1beta2/{name}:download",
      "GET /v1beta2/{parent}/models",
      "POST /v1beta2/{parent}/models",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FirebaseMlClient", () => {
  test("listModels hits the parent models path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ models: [sampleModel], nextPageToken: "n" }));
    const client = new FirebaseMlClient({ fetch, accessToken: "tok" });
    const result = await client.listModels("projects/demo", {
      filter: "tags: abc",
      pageSize: 10,
      pageToken: "p",
    });
    expect(result.models?.[0]?.displayName).toBe("my_model");
    expect(result.nextPageToken).toBe("n");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://firebaseml.googleapis.com/v1beta2/projects/demo/models?filter=tags%3A+abc&pageSize=10&pageToken=p"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createModel posts the model as JSON and returns the operation", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOperation));
    const client = createClient({ fetch, apiKey: "k" });
    const operation = await client.createModel("projects/demo", {
      displayName: "my_model",
      tfliteModel: { gcsTfliteUri: "gs://bucket/model.tflite" },
    });
    expect(operation.done).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "my_model",
      tfliteModel: { gcsTfliteUri: "gs://bucket/model.tflite" },
    });
  });

  test("updateModel sends PATCH with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOperation));
    const client = new FirebaseMlClient({ fetch });
    await client.updateModel("projects/demo/models/m1", { displayName: "renamed" }, {
      updateMask: "display_name",
    });
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/demo/models/m1");
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("getOperation and deleteModel address the resource name path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleOperation) : json({})
    );
    const client = new FirebaseMlClient({ fetch });
    const operation = await client.getOperation("projects/demo/operations/op1");
    expect(operation.name).toBe("projects/demo/operations/op1");
    const empty = await client.deleteModel("projects/demo/models/m1");
    expect(empty).toEqual({});
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1beta2/projects/demo/operations/op1",
      "DELETE /v1beta2/projects/demo/models/m1",
    ]);
  });

  test("downloadModel reads the download response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        downloadUri: "https://storage.example/model.tflite",
        expireTime: "2024-01-01T00:00:00.000000Z",
        modelFormat: "TFLITE",
        sizeBytes: "1024",
      })
    );
    const client = new FirebaseMlClient({ fetch });
    const download = await client.downloadModel("projects/demo/models/m1");
    expect(download.modelFormat).toBe("TFLITE");
    expect(download.sizeBytes).toBe("1024");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta2/projects/demo/models/m1:download");
  });

  test("forwards the Google system parameters as query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FirebaseMlClient({ fetch });
    await client.getOperation("projects/demo/operations/op1", {
      system: {
        xgafv: "2",
        alt: "json",
        prettyPrint: true,
        quotaUser: "user-1",
        fields: "name,done",
        callback: "cb",
        oauthToken: "ot",
        uploadProtocol: "raw",
        uploadType: "media",
        accessToken: "at",
      },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("fields")).toBe("name,done");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("oauth_token")).toBe("ot");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("access_token")).toBe("at");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new FirebaseMlClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1beta2/{name}", { name: "../../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1beta2/{name}", { name: "projects%2Fdemo" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1beta2/{name}", {})).toThrow("Missing required path parameter");
    expect(() => new FirebaseMlClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new FirebaseMlClient({ baseUrl: "https://example.test/root/" }).buildUrl("/v1beta2/x").toString()
    ).toBe("https://example.test/root/v1beta2/x");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow" }, 429, { "Retry-After": "0" }) : json({ models: [] })
    );
    const client = new FirebaseMlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listModels("projects/demo")).resolves.toEqual({ models: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new FirebaseMlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("projects/demo/operations/op1").catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new FirebaseMlClient({ fetch, maxRetries: 3 });
    await expect(client.downloadModel("projects/demo/models/none")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FirebaseMlClient({ fetch, maxRetries: 0 });
    await expect(client.listModels("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new FirebaseMlClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getOperation("projects/demo/operations/op1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new FirebaseMlClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/demo/operations/op1", {
      signal: controller.signal,
    })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_models handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ models: [sampleModel] }));
    const tools = createMcpTools(new FirebaseMlClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_models");
    if (!tool) {
      throw new Error("list_models tool missing");
    }
    const result = await tool.handler({ parent: "projects/demo", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").models[0].displayName).toBe("my_model");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("download_model validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new FirebaseMlClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("download_model", { name: "not a/resource name!" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("download_model", { name: "projects/demo/models/m1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_model, update_model and delete_model handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/models") ? json(sampleOperation) : json({})
    );
    const server = createMcpServer(new FirebaseMlClient({ fetch }));
    const created = await server.callTool("create_model", {
      parent: "projects/demo",
      model: { displayName: "my_model", tfliteModel: { gcsTfliteUri: "gs://b/m.tflite" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("projects/demo/operations/op1");
    const updated = await server.callTool("update_model", {
      name: "projects/demo/models/m1",
      model: { displayName: "renamed" },
      updateMask: "display_name",
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_model", { name: "projects/demo/models/m1" });
    expect(deleted.content[0]?.text).toBe("{}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "DELETE"]);
  });

  test("get_operation handler forwards system parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOperation));
    const server = createMcpServer(new FirebaseMlClient({ fetch }));
    const result = await server.callTool("get_operation", {
      name: "projects/demo/operations/op1",
      system: { alt: "json", prettyPrint: false },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new FirebaseMlClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi");
    expect(server.version).toBe("v1beta2");
  });
});
