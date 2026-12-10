import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApimaticTransformerClient,
  SDK_ENDPOINTS,
  TRANSFORM_FORMATS,
  createClient,
} from "../src/client.js";
import {
  ConvertApiInput,
  MCP_TOOLS,
  createConvertApiTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  body: string;
}

const CONVERTED = { swagger: "2.0", info: { title: "Converted", version: "1.0" }, paths: {} };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, contentType: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    const rawBody = init?.body;
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("Accept"),
      body: rawBody instanceof FormData ? await new Response(rawBody).text() : String(rawBody ?? ""),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /transform", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/transform");
    expect(endpoint?.operationId).toBe("ConvertAPI");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/transform");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("convert_api_description")?.path).toBe("/transform");
  });

  test("exposes every documented transform format", () => {
    expect([...TRANSFORM_FORMATS]).toEqual([
      "swagger10",
      "swagger20",
      "swaggeryaml",
      "apiblueprint",
      "wadl2009",
      "raml",
      "apimatic",
    ]);
  });
});

describe("ApimaticTransformerClient", () => {
  test("posts multipart url and format query to /transform", async () => {
    const mock = makeFetch([jsonResponse(CONVERTED)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.transform({
      format: "swagger20",
      url: "https://example.test/openapi.json",
      apiKey: "secret-key",
    });

    expect(result.contentType).toContain("application/json");
    expect(result.data).toEqual(CONVERTED);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apimatic.io");
    expect(url.pathname).toBe("/api/transform/transform");
    expect(url.searchParams.get("format")).toBe("swagger20");
    expect(url.searchParams.get("apikey")).toBe("secret-key");
    expect(call?.body).toContain('name="url"');
    expect(call?.body).toContain("https://example.test/openapi.json");
  });

  test("uploads inline file content as multipart data", async () => {
    const mock = makeFetch([jsonResponse(CONVERTED)]);
    const client = new ApimaticTransformerClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.transform({
      format: "raml",
      file: { content: '{"openapi":"3.0.0"}', filename: "spec.json", contentType: "application/json" },
    });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/transform?format=raml");
    expect(mock.calls[0]?.body).toContain('filename="spec.json"');
    expect(mock.calls[0]?.body).toContain('{"openapi":"3.0.0"}');
  });

  test("returns raw YAML text when the response is not JSON", async () => {
    const mock = makeFetch([textResponse("swagger: '2.0'\n", "application/x-yaml")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.transform({ format: "swaggeryaml", url: "https://example.test/s.json" });

    expect(result.contentType).toContain("yaml");
    expect(result.data).toBe("swagger: '2.0'\n");
    expect(result.raw).toContain("swagger");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(CONVERTED),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.transform({ format: "apimatic", url: "https://example.test/a.json" });

    expect(result.data).toEqual(CONVERTED);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(CONVERTED),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.transform({ format: "wadl2009", url: "https://example.test/w.wadl" });

    expect(result.data).toEqual(CONVERTED);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.transform({ format: "swagger10", url: "https://example.test/x.json" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 JSON response is malformed", async () => {
    const mock = makeFetch([textResponse("{not json", "application/json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.transform({ format: "swagger20", url: "https://example.test/x.json" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an unsupported format and a payload without url or file", async () => {
    const mock = makeFetch([jsonResponse(CONVERTED)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.transform({ format: "bogus" as unknown as "raml", url: "https://example.test/x.json" })
    ).rejects.toThrow("Unsupported transform format");
    await expect(client.transform({ format: "raml" })).rejects.toThrow(
      "Provide either a url or a file to transform"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header injection through configured headers", async () => {
    const mock = makeFetch([jsonResponse(CONVERTED)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });

    await expect(
      client.transform({ format: "raml", url: "https://example.test/x.raml" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("convert_api_description validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CONVERTED)]);
    const tool = createConvertApiTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      format: "apiblueprint",
      url: "https://example.test/api.md",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data).toEqual(CONVERTED);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("format")).toBe("apiblueprint");
  });

  test("schema rejects an unknown format, a non-url and unknown properties", () => {
    expect(ConvertApiInput.safeParse({ format: "bogus", url: "https://example.test/a.json" }).success).toBe(
      false
    );
    expect(ConvertApiInput.safeParse({ format: "raml", url: "not-a-url" }).success).toBe(false);
    expect(
      ConvertApiInput.safeParse({ format: "raml", url: "https://example.test/a.raml", extra: 1 }).success
    ).toBe(false);
  });

  test("handler refuses input without url or file", async () => {
    const mock = makeFetch([jsonResponse(CONVERTED)]);
    const tool = createConvertApiTool({ fetch: mock.fetch });

    await expect(tool.handler({ format: "raml" })).rejects.toThrow(
      "Provide either a url or a file to transform"
    );
    expect(mock.calls.length).toBe(0);
  });
});
