import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataflowKitClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ParseSchema,
  UrlToPdfSchema,
  createFetchPageTool,
  createParseTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200, contentType = "text/plain; charset=utf-8"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const FETCH_BODY = { type: "base" as const, url: "https://example.com/" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "POST /convert/url/pdf",
      "POST /convert/url/screenshot",
      "POST /fetch",
      "POST /parse",
      "POST /serp",
    ]);
  });

  test("MCP_TOOLS covers all five OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(5);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual([
      "POST /convert/url/pdf",
      "POST /convert/url/screenshot",
      "POST /fetch",
      "POST /parse",
      "POST /serp",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("url_to_pdf")?.path).toBe("/convert/url/pdf");
    expect(findTool("fetch_page")?.operationId).toBe("fetch");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("DataflowKitClient", () => {
  test("fetchPage posts the body to /fetch with the api_key query parameter", async () => {
    const mock = makeFetch([textResponse("<html><body>ok</body></html>")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.fetchPage(FETCH_BODY);

    expect(result.status).toBe(200);
    expect(result.data).toBe("<html><body>ok</body></html>");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.dataflowkit.com");
    expect(url.pathname).toBe("/v1/fetch");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(FETCH_BODY);
  });

  test("parse returns the decoded JSON array of extracted rows", async () => {
    const rows = [{ Name_text: "Ethan Aguirre", Number_text: "1" }];
    const mock = makeFetch([jsonResponse(rows)]);
    const client = new DataflowKitClient({ fetch: mock.fetch, baseUrl: "https://proxy.test/v1" });
    const result = await client.parse(
      {
        name: "test.dataflowkit.com",
        format: "json",
        fields: [{ name: "Name", selector: "#cards a", type: 2, attrs: ["href", "text"] }],
        request: { type: "chrome", url: "https://test.dataflowkit.com/persons/page-0" },
        paginator: { nextPageSelector: ".page-link", pageNum: 2 },
        path: false,
      },
      "explicit-key"
    );

    expect(result.data).toEqual(rows);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe("/v1/parse");
    expect(url.searchParams.get("api_key")).toBe("explicit-key");
  });

  test("serp and the conversion endpoints hit their own paths", async () => {
    const mock = makeFetch([
      jsonResponse([{ link_text: "Dataflow kit" }]),
      textResponse("%PDF-1.4", 200, "application/pdf"),
      textResponse("PNGDATA", 200, "image/png"),
    ]);
    const client = createClient({ fetch: mock.fetch });

    await client.serp({
      name: "duckduckgo",
      format: "json",
      fields: [{ name: "link", selector: ".result__a", type: 2, attrs: ["href", "text"] }],
      url: "https://duckduckgo.com/?q=Dataflow+kit",
      type: "chrome",
      proxy: "country-any",
    });
    await client.urlToPdf({ url: "https://dataflowkit.com", paperSize: "A4" });
    const shot = await client.urlToScreenshot({ url: "https://dataflowkit.com", format: "png", width: 800 });

    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/serp",
      "/v1/convert/url/pdf",
      "/v1/convert/url/screenshot",
    ]);
    expect(shot.contentType).toBe("image/png");
    expect(shot.body.byteLength).toBe(7);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      textResponse("done"),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchPage(FETCH_BODY);

    expect(result.data).toBe("done");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries then fails", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.fetchPage(FETCH_BODY)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([textResponse("Invalid API key", 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.urlToPdf({ url: "https://dataflowkit.com" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(401);
      expect((error as ApiError).body).toBe("Invalid API key");
    }
    expect(mock.calls.length).toBe(1);
  });

  test("rejects an invalid URL payload before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.fetchPage({ type: "base", url: "" })).rejects.toThrow("url is required");
    await expect(
      client.parse({ name: "n", format: "json", fields: [], request: { type: "base", url: "https://a.test" } })
    ).rejects.toThrow("at least one field is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("fetch_page handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([textResponse("<html>page</html>")]);
    const tool = createFetchPageTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ request: FETCH_BODY, apiKey: "k" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data).toBe("<html>page</html>");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/fetch");
  });

  test("parse_page handler forwards nested field details to /parse", async () => {
    const mock = makeFetch([jsonResponse([{ Number_text: "1" }])]);
    const tool = createParseTool({ fetch: mock.fetch });
    const input = {
      apiKey: "k",
      request: {
        name: "test.dataflowkit.com",
        format: "json",
        fields: [
          {
            name: "Number",
            selector: ".badge-primary",
            type: 1,
            attrs: ["text"],
            filters: [{ name: "trim" }],
            details: {
              name: "detail",
              format: "json",
              fields: [{ name: "Name", selector: "#cards a", type: 2, attrs: ["href", "text"] }],
              request: { type: "chrome", url: "https://test.dataflowkit.com/persons/1" },
            },
          },
        ],
        request: { type: "chrome", url: "https://test.dataflowkit.com/persons/page-0" },
      },
    };
    const parsed = tool.inputSchema.safeParse(input);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data).toEqual([{ Number_text: "1" }]);
    const sent = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(sent.fields[0].details.request.url).toBe("https://test.dataflowkit.com/persons/1");
  });

  test("schemas reject malformed payloads", () => {
    expect(UrlToPdfSchema.safeParse({ request: { url: "https://a.test" } }).success).toBe(true);
    expect(UrlToPdfSchema.safeParse({ request: { url: "https://a.test", paperSize: "B5" } }).success).toBe(false);
    expect(ParseSchema.safeParse({ request: { name: "n", format: "json", fields: [] } }).success).toBe(false);
    expect(ParseSchema.safeParse({ request: {}, unexpected: true }).success).toBe(false);
  });
});
