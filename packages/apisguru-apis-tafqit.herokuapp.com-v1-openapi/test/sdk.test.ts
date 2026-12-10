import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TafqitClient, createClient } from "../src/client.js";
import { MCP_TOOLS, convertInput, createMcpServer, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  trace: string | null;
  form: FormData | null;
}

const ARABIC_RESULT = "ألفان وخمسمائة وتسعة عشر ريالاً";

function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...headers } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("Accept"),
      trace: headers.get("X-Trace"),
      form: init?.body instanceof FormData ? init.body : null,
    });
    return queue.shift() ?? textResponse("unexpected call", 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/convert");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("convert");
  });

  test("MCP_TOOLS mirrors the SDK manifest with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("tafqit_convert")?.path).toBe("/convert");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("TafqitClient", () => {
  test("convert posts multipart form data to /convert and returns the Arabic text", async () => {
    const mock = makeFetch([textResponse(ARABIC_RESULT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.convert({ the_number: "2519.50", unit: "ريال سعودي" });

    expect(result).toBe(ARABIC_RESULT);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.form?.get("the_number")).toBe("2519.50");
    expect(call?.form?.get("unit")).toBe("ريال سعودي");
    expect(call?.form?.get("hundreds_form")).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/convert");
  });

  test("convert omits optional fields and forwards hundreds_form when given", async () => {
    const mock = makeFetch([textResponse("مائة"), textResponse("مئة")]);
    const client = new TafqitClient({ fetch: mock.fetch });
    await client.convert({ the_number: "100" });
    await client.convert({ the_number: "100", hundreds_form: "مئة" });

    expect(mock.calls[0]?.form?.get("unit")).toBeNull();
    expect(mock.calls[1]?.form?.get("hundreds_form")).toBe("مئة");
  });

  test("custom headers are sent and the Accept header is always set", async () => {
    const mock = makeFetch([textResponse("خمسة")]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "abc123" } });
    await client.convert({ the_number: "5" });

    expect(mock.calls[0]?.trace).toBe("abc123");
    expect(mock.calls[0]?.accept).toContain("application/json");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      textResponse("rate limited", 429, { "Retry-After": "0" }),
      textResponse(ARABIC_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.convert({ the_number: "2519.50" });

    expect(result).toBe(ARABIC_RESULT);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      textResponse("unavailable", 503),
      textResponse("unavailable", 503),
      textResponse(ARABIC_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.convert({ the_number: "7" });

    expect(result).toBe(ARABIC_RESULT);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a non-retryable 404 without retrying", async () => {
    const mock = makeFetch([textResponse("not found", 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.convert({ the_number: "1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([textResponse(ARABIC_RESULT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.convert({ the_number: "1" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([textResponse(ARABIC_RESULT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.convert({ the_number: "1" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK operation", async () => {
    const mock = makeFetch(MCP_TOOLS.map(() => textResponse(ARABIC_RESULT)));
    const server = createMcpServer({ fetch: mock.fetch });
    const argsByTool: Record<string, unknown> = {
      tafqit_convert: { the_number: "2519.50", unit: "ريال سعودي", hundreds_form: "مائة" },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBe(ARABIC_RESULT);
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys.sort()).toEqual(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort());
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([textResponse(ARABIC_RESULT)]);
    const tools = createTools(new TafqitClient({ fetch: mock.fetch }));
    const convert = tools.find((tool) => tool.name === "tafqit_convert");
    expect(convert).toBeDefined();

    await expect(convert?.handler({ the_number: "" })).rejects.toThrow();
    await expect(convert?.handler({})).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([textResponse(ARABIC_RESULT)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("convert schema rejects unknown properties and empty numbers", () => {
    expect(convertInput.safeParse({ the_number: "10", extra: true }).success).toBe(false);
    expect(convertInput.safeParse({ the_number: "" }).success).toBe(false);
    expect(convertInput.safeParse({ the_number: "10" }).success).toBe(true);
    expect(convertInput.safeParse({ the_number: "10", unit: "متر مربع", hundreds_form: "مئة" }).success).toBe(true);
  });
});
