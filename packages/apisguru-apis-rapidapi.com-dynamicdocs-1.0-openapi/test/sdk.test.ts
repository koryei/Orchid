import { describe, expect, test } from "bun:test";
import { ApiError, DynamicDocsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { CompileInput, MCP_TOOLS, createCompileTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SAMPLE = {
  documentStatusUrl:
    "https://advicement-prod-api-calls.s3.eu-west-1.amazonaws.com/testRapid/rapid-simple-contract/output/progress.json",
};

const TEMPLATE_TOKEN = "7a582350acb835ed";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /templates/{template-token}/compile", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/templates/{template-token}/compile");
    expect(endpoint?.operationId).toBe("compile");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "POST" && entry.path === "/templates/{template-token}/compile"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("compile_document")?.operationId).toBe("compile");
  });
});

describe("DynamicDocsClient", () => {
  test("posts JSON data to the compile path and returns the document status url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.compile({
      templateToken: TEMPLATE_TOKEN,
      data: { amount: "ZAR 100 000", client: { firstName: "John" } },
    });

    expect(result.documentStatusUrl).toContain("progress.json");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://dynamicdocs.p.rapidapi.com");
    expect(url.pathname).toBe(`/templates/${TEMPLATE_TOKEN}/compile`);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      amount: "ZAR 100 000",
      client: { firstName: "John" },
    });
  });

  test("forwards every documented query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new DynamicDocsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.compile({
      templateToken: TEMPLATE_TOKEN,
      docUrlExpiresIn: 3600,
      latexCompiler: "lualatex",
      latexRuns: 3,
      mainFileName: "inputFile.tex",
      docFileName: "brilliantDocument",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("doc-url-expires-in")).toBe("3600");
    expect(url.searchParams.get("latex-compiler")).toBe("lualatex");
    expect(url.searchParams.get("latex-runs")).toBe("3");
    expect(url.searchParams.get("main-file-name")).toBe("inputFile.tex");
    expect(url.searchParams.get("doc-file-name")).toBe("brilliantDocument");
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.compile({ templateToken: TEMPLATE_TOKEN });

    expect(result.documentStatusUrl).toBe(SAMPLE.documentStatusUrl);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.compile({ templateToken: TEMPLATE_TOKEN });

    expect(result.documentStatusUrl).toBe(SAMPLE.documentStatusUrl);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "Unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.compile({ templateToken: TEMPLATE_TOKEN })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.compile({ templateToken: TEMPLATE_TOKEN })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty template token before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.compile({ templateToken: "" })).rejects.toThrow("templateToken is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path traversal template token", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.compile({ templateToken: "../admin" })).rejects.toThrow(
      "templateToken must not contain a path separator"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an out of range latex run count", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.compile({ templateToken: TEMPLATE_TOKEN, latexRuns: 9 })).rejects.toThrow(
      "latexRuns must be between 1 and 3"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("compile_document handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createCompileTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      templateToken: TEMPLATE_TOKEN,
      data: { amount: "EUR 10" },
      docFileName: "invoice",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.documentStatusUrl).toBe(SAMPLE.documentStatusUrl);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("doc-file-name")).toBe("invoice");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ amount: "EUR 10" });
  });

  test("compile_document schema rejects an empty template token", () => {
    const parsed = CompileInput.safeParse({ templateToken: "" });
    expect(parsed.success).toBe(false);
  });

  test("compile_document schema rejects unknown properties", () => {
    const parsed = CompileInput.safeParse({ templateToken: TEMPLATE_TOKEN, unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
