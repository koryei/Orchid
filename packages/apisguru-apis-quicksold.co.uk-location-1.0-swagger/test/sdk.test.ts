import { describe, expect, test } from "bun:test";
import {
  ApiError,
  QuicksoldLocationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  wgs84ToOsgb36Input,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  body: string | null;
}

const SUCCESS = {
  status: 200,
  message: "OK",
  path: "/v1/wgs84ToOsgb36/51.5074/-0.1278",
  timestamp: 1_700_000_000_000,
  data: { easting: 530_000, northing: 180_000 },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(["GET /v1/wgs84ToOsgb36/{latitude}/{longitude}"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("wgs84ToOsgb36UsingGET");
  });

  test("MCP_TOOLS covers the same operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("wgs84_to_osgb36")?.path).toBe("/v1/wgs84ToOsgb36/{latitude}/{longitude}");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("QuicksoldLocationClient", () => {
  test("wgs84ToOsgb36 builds the path template with encoded coordinates", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.wgs84ToOsgb36({ latitude: "51.5074", longitude: "-0.1278" });

    expect(result.status).toBe(200);
    expect(result.data).toEqual({ easting: 530_000, northing: 180_000 });
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://quicksold.co.uk");
    expect(url.pathname).toBe("/v1/wgs84ToOsgb36/51.5074/-0.1278");
  });

  test("respects a custom base URL with a path prefix", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = new QuicksoldLocationClient({ fetch: mock.fetch, baseUrl: "https://example.test/api/" });
    await client.wgs84ToOsgb36({ latitude: "53.4808", longitude: "-2.2426" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/wgs84ToOsgb36/53.4808/-2.2426");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SUCCESS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.wgs84ToOsgb36({ latitude: "1", longitude: "2" });

    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(SUCCESS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.wgs84ToOsgb36({ latitude: "1", longitude: "2" });

    expect(result.message).toBe("OK");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.wgs84ToOsgb36({ latitude: "1", longitude: "2" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.wgs84ToOsgb36({ latitude: "1", longitude: "2" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.wgs84ToOsgb36({ latitude: "1", longitude: "2" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.wgs84ToOsgb36({ latitude: "1", longitude: "2" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal characters in coordinates", () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.wgs84ToOsgb36({ latitude: "../admin", longitude: "2" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.wgs84ToOsgb36({ latitude: "1", longitude: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK endpoint", async () => {
    const responses = MCP_TOOLS.map(() => jsonResponse(SUCCESS));
    const mock = makeFetch(responses);
    const server = createMcpServer({ fetch: mock.fetch });
    const argsByTool: Record<string, unknown> = {
      wgs84_to_osgb36: { latitude: "51.5074", longitude: "-0.1278" },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys).toEqual(["GET /v1/wgs84ToOsgb36/51.5074/-0.1278"]);
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const tools = createTools(new QuicksoldLocationClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "wgs84_to_osgb36");
    expect(tool).toBeDefined();

    await expect(tool?.handler({ latitude: "abc", longitude: "2" })).rejects.toThrow();
    await expect(tool?.handler({ latitude: "1" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("input schema is strict and enforces decimal coordinates", () => {
    expect(wgs84ToOsgb36Input.safeParse({ latitude: "51.5", longitude: "-0.12" }).success).toBe(true);
    expect(wgs84ToOsgb36Input.safeParse({ latitude: "51.5", longitude: "-0.12", extra: true }).success).toBe(false);
    expect(wgs84ToOsgb36Input.safeParse({ latitude: "", longitude: "1" }).success).toBe(false);
    expect(wgs84ToOsgb36Input.safeParse({ latitude: "51.5" }).success).toBe(false);
  });
});
