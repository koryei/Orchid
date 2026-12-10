import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenApiGeneratorClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const sampleOptions = {
  packageName: {
    opt: "packageName",
    type: "string",
    description: "package name",
    default: "openapi",
  },
  sourceFolder: {
    opt: "sourceFolder",
    type: "string",
    description: "source folder",
    enum: { src: "src", lib: "lib" },
  },
};

const sampleReceipt = {
  code: "d40029be-eda6-4d62-b1ef-d05e2e91a72a",
  link: "https://api.openapi-generator.tech/api/gen/download/d40029be-eda6-4d62-b1ef-d05e2e91a72a",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/gen/clients",
      "GET /api/gen/clients/{language}",
      "POST /api/gen/clients/{language}",
      "GET /api/gen/download/{fileId}",
      "GET /api/gen/servers",
      "GET /api/gen/servers/{framework}",
      "POST /api/gen/servers/{framework}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OpenApiGeneratorClient", () => {
  test("clientOptions hits /api/gen/clients and decodes the language list", async () => {
    const { fetch, calls } = mockFetch(() => json(["go", "typescript", "java"]));
    const client = new OpenApiGeneratorClient({ fetch });
    const languages = await client.clientOptions();
    expect(languages).toEqual(["go", "typescript", "java"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.openapi-generator.tech/api/gen/clients");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json, application/octet-stream");
  });

  test("getClientOptions and getServerOptions encode their path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOptions));
    const client = createClient({ fetch });
    const clientOptions = await client.getClientOptions("typescript-fetch");
    expect(clientOptions.packageName?.default).toBe("openapi");
    const serverOptions = await client.getServerOptions("spring");
    expect(serverOptions.sourceFolder?.enum?.src).toBe("src");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/gen/clients/typescript-fetch",
      "/api/gen/servers/spring",
    ]);
  });

  test("generateClient posts the GeneratorInput body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleReceipt));
    const client = new OpenApiGeneratorClient({ fetch });
    const receipt = await client.generateClient("go", {
      openAPIUrl: "https://example.test/petstore.yaml",
      options: { packageName: "petstore" },
    });
    expect(receipt.code).toBe(sampleReceipt.code);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      openAPIUrl: "https://example.test/petstore.yaml",
      options: { packageName: "petstore" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/gen/clients/go");
  });

  test("generateServerForLanguage posts to the framework path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleReceipt));
    const client = new OpenApiGeneratorClient({ fetch, baseUrl: "https://example.test/root/" });
    const receipt = await client.generateServerForLanguage("spring", {
      spec: { openapi: "3.0.0", info: { title: "t", version: "1" } },
    });
    expect(receipt.link).toBe(sampleReceipt.link);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/api/gen/servers/spring");
  });

  test("downloadFile returns the raw binary payload", async () => {
    const payload = new TextEncoder().encode("zip-bytes");
    const { fetch, calls } = mockFetch(() => new Response(payload, { status: 200 }));
    const client = new OpenApiGeneratorClient({ fetch });
    const buffer = await client.downloadFile(sampleReceipt.code);
    expect(new TextDecoder().decode(buffer)).toBe("zip-bytes");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/api/gen/download/${sampleReceipt.code}`
    );
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OpenApiGeneratorClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getClientOptions("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.downloadFile("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/api/gen/clients/{language}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(
      () => new OpenApiGeneratorClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/gen/clients")
    ).toThrow("Unsupported protocol");
    const client = new OpenApiGeneratorClient({ baseUrl: "https://example.test/v1" });
    expect(client.buildUrl("/api/gen/servers").toString()).toBe("https://example.test/v1/api/gen/servers");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["go"])
    );
    const client = new OpenApiGeneratorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clientOptions()).resolves.toEqual(["go"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OpenApiGeneratorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serverOptions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OpenApiGeneratorClient({ fetch, maxRetries: 3 });
    await expect(client.getClientOptions("go")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OpenApiGeneratorClient({ fetch, maxRetries: 0 });
    await expect(client.serverOptions()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts through the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new OpenApiGeneratorClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.clientOptions({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OpenApiGeneratorClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.clientOptions()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("client_options handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["go", "java"]));
    const tools = createMcpTools(new OpenApiGeneratorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "client_options");
    if (!tool) {
      throw new Error("client_options tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"go\",\"java\"]");
  });

  test("generate_client validates input and forwards the GeneratorInput payload", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleReceipt));
    const server = createMcpServer(new OpenApiGeneratorClient({ fetch }));
    const invalid = await server.callTool("generate_client", { language: "go" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("generate_client", {
      language: "go",
      generatorInput: { openAPIUrl: "https://example.test/petstore.yaml", options: { a: "b" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(sampleReceipt);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      openAPIUrl: "https://example.test/petstore.yaml",
      options: { a: "b" },
    });
  });

  test("download_file decodes the binary payload and reports HTTP failures", async () => {
    const okFetch = mockFetch(() => new Response(new TextEncoder().encode("archive"))).fetch;
    const okServer = createMcpServer(new OpenApiGeneratorClient({ fetch: okFetch }));
    const ok = await okServer.callTool("download_file", { fileId: "abc-123" });
    expect(ok.content[0]?.text).toBe("archive");

    const failFetch = mockFetch(() => json({ message: "gone" }, 404)).fetch;
    const failServer = createMcpServer(new OpenApiGeneratorClient({ fetch: failFetch, maxRetries: 0 }));
    const failure = await failServer.callTool("download_file", { fileId: "abc-123" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("get_server_options rejects traversal input without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOptions));
    const server = createMcpServer(new OpenApiGeneratorClient({ fetch }));
    const injected = await server.callTool("get_server_options", { framework: "../secret" });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_server_options", { framework: "spring" });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OpenApiGeneratorClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-openapi-generator.tech-6.5.0-openapi");
    expect(server.version).toBe("6.5.0");
  });
});
