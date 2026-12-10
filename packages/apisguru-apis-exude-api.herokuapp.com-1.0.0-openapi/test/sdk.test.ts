import { describe, expect, test } from "bun:test";
import { ApiError, ExudeClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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

function describeEntry(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (value !== null && typeof value === "object" && "name" in value && "type" in value) {
    const file = value as { name: string; type: string };
    const mediaType = file.type.split(";")[0] ?? file.type;
    return `${file.name}:${mediaType}`;
  }
  return String(value);
}

async function formEntries(body: BodyInit | null | undefined): Promise<Record<string, string>> {
  if (!(body instanceof FormData)) {
    throw new Error("expected a FormData request body");
  }
  const out: Record<string, string> = {};
  for (const [key, value] of body.entries()) {
    out[key] = describeEntry(value);
  }
  return out;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /exude/{type}/data",
      "POST /exude/{type}/file",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ExudeClient", () => {
  test("filterStoppings posts multipart data to the type path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "cat" }));
    const client = new ExudeClient({ fetch });
    const result = await client.filterStoppings("stopping", { data: "the cat" });
    expect(result).toEqual({ data: "cat" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://exude-api.herokuapp.com/exude/stopping/data");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(await formEntries(calls[0]?.body)).toEqual({ data: "the cat" });
  });

  test("filterStoppings forwards every link as a repeated form field", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "filtered" }));
    const client = createClient({ fetch });
    await client.filterStoppings("swear", {
      data: "raw",
      links: ["https://example.test/a", "https://example.test/b"],
    });
    const body = calls[0]?.body;
    if (!(body instanceof FormData)) {
      throw new Error("expected FormData");
    }
    expect(body.getAll("links")).toEqual(["https://example.test/a", "https://example.test/b"]);
    expect(body.get("data")).toBe("raw");
  });

  test("filterFileDataStoppings uploads a named file blob", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "clean" }));
    const client = new ExudeClient({ fetch, baseUrl: "http://localhost:8080" });
    const blob = new Blob(["the cat"], { type: "text/plain" });
    const result = await client.filterFileDataStoppings("stopping", blob, {
      filename: "notes.txt",
    });
    expect(result.data).toBe("clean");
    expect(calls[0]?.url).toBe("http://localhost:8080/exude/stopping/file");
    expect(await formEntries(calls[0]?.body)).toEqual({ file: "notes.txt:text/plain" });
  });

  test("encodes the type path parameter and rejects traversal values", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "ok" }));
    const client = new ExudeClient({ fetch });
    await client.filterStoppings("stop ping", { data: "x" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/exude/stop%20ping/data");
    expect(() => client.buildUrl("/exude/{type}/data", { type: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/exude/{type}/data")).toThrow("Missing required path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: "ok" })
    );
    const client = new ExudeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.filterStoppings("stopping", { data: "x" })).resolves.toEqual({ data: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ExudeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.filterStoppings("stopping").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 400));
    const client = new ExudeClient({ fetch, maxRetries: 3 });
    await expect(client.filterStoppings("stopping", { data: "x" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ExudeClient({ fetch, maxRetries: 0 });
    await expect(client.filterStoppings("stopping")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ExudeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.filterStoppings("stopping", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const ftpClient = new ExudeClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/exude/{type}/data", { type: "stopping" })).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ data: "x" }));
    const evil = new ExudeClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(evil.filterStoppings("stopping")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /exude/{type}/data",
      "POST /exude/{type}/file",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("filter_text_stopping_words handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "filtered" }));
    const tools = createMcpTools(new ExudeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "filter_text_stopping_words");
    if (!tool) {
      throw new Error("filter_text_stopping_words tool missing");
    }
    const result = await tool.handler({ type: "stopping", data: "the cat" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":\"filtered\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/exude/stopping/data");
  });

  test("filter_file_stopping_words validates input and uploads content", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "clean" }));
    const server = createMcpServer(new ExudeClient({ fetch }));
    const invalid = await server.callTool("filter_file_stopping_words", { type: "stopping" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("filter_file_stopping_words", {
      type: "stopping",
      content: "the cat",
      filename: "doc.txt",
    });
    expect(ok.isError).toBeUndefined();
    expect(await formEntries(calls[0]?.body)).toEqual({ file: "doc.txt:text/plain" });
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new ExudeClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("filter_text_stopping_words", { type: "stopping" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ExudeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
