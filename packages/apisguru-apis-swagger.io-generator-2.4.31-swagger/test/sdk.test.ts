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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
      "GET /gen/clients",
      "GET /gen/clients/{language}",
      "POST /gen/clients/{language}",
      "GET /gen/download/{fileId}",
      "GET /gen/servers",
      "GET /gen/servers/{framework}",
      "POST /gen/servers/{framework}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("clientOptions lists generator languages", async () => {
    const { fetch, calls } = mockFetch(() => json(["java", "typescript-fetch"]));
    const client = new OrchidClient({ fetch });
    const languages = await client.clientOptions();
    expect(languages).toEqual(["java", "typescript-fetch"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://generator.swagger.io/api/gen/clients");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getClientOptions encodes the language path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ "modelPackage": { optionName: "modelPackage" } }));
    const client = createClient({ fetch });
    const options = await client.getClientOptions("typescript-fetch");
    expect(options.modelPackage?.optionName).toBe("modelPackage");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/gen/clients/typescript-fetch");
  });

  test("generateClient posts a JSON body and returns a download code", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "d40029be", link: "http://generator.swagger.io/api/gen/download/d40029be" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.generateClient("java", {
      swaggerUrl: "http://petstore.swagger.io/v2/swagger.json",
      options: { library: "okhttp-gson" },
    });
    expect(result.code).toBe("d40029be");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      swaggerUrl: "http://petstore.swagger.io/v2/swagger.json",
      options: { library: "okhttp-gson" },
    });
  });

  test("downloadFile returns the raw generated payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("zip-bytes", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const payload = await client.downloadFile("d40029be");
    expect(payload).toBe("zip-bytes");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/gen/download/d40029be");
  });

  test("serverOptions and getServerOptions hit the server generator routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/api/gen/servers" ? json(["spring", "nodejs-server"]) : json({})
    );
    const client = new OrchidClient({ fetch });
    expect(await client.serverOptions()).toEqual(["spring", "nodejs-server"]);
    await client.getServerOptions("spring");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/api/gen/servers",
      "/api/gen/servers/spring",
    ]);
  });

  test("generateServerForLanguage posts to the framework route", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "abc", link: "http://x/api/gen/download/abc" }));
    const client = new OrchidClient({ fetch });
    const result = await client.generateServerForLanguage("spring", { usingFlattenSpec: true });
    expect(result.link).toBe("http://x/api/gen/download/abc");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/gen/servers/spring");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["java"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clientOptions()).resolves.toEqual(["java"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serverOptions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad language" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getClientOptions("java")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.clientOptions({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/gen/clients")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.getClientOptions("../servers")).toThrow("Unsafe path parameter");
  });

  test("injects CRLF-free custom headers only", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc" } });
    await client.clientOptions();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    const hostile = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(hostile.clientOptions()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /gen/clients",
      "GET /gen/clients/{language}",
      "POST /gen/clients/{language}",
      "GET /gen/download/{fileId}",
      "GET /gen/servers",
      "GET /gen/servers/{framework}",
      "POST /gen/servers/{framework}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("client_options handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["java"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "client_options");
    if (!tool) {
      throw new Error("client_options tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"java\"]");
  });

  test("generate_client validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("generate_client", { language: "java" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("generate_client", {
      language: "java",
      body: { swaggerUrl: "http://petstore.swagger.io/v2/swagger.json" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("download_file and generate_server handlers round-trip", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.startsWith("/api/gen/download/") ? new Response("bytes") : json({ code: "c1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("download_file", { fileId: "c1" })).content[0]?.text).toBe("bytes");
    const generated = await server.callTool("generate_server", {
      framework: "spring",
      body: { spec: { openapi: "3.0.0" } },
    });
    expect(generated.isError).toBeUndefined();
    expect(generated.content[0]?.text).toBe("{\"code\":\"c1\"}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
