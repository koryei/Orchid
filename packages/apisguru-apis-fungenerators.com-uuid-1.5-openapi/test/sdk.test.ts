import { describe, expect, test } from "bun:test";
import { API_KEY_HEADER, ApiError, SDK_ENDPOINTS, UuidClient, createClient } from "../src/client.js";
import {
  GenerateUuidByVersionInput,
  GenerateUuidInput,
  MCP_TOOLS,
  ParseUuidInput,
  createGenerateUuidByVersionTool,
  createGenerateUuidTool,
  createParseUuidTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  apiKey: string | null;
  accept: string | null;
}

const GENERATE_SAMPLE = {
  success: { total: 3 },
  contents: {
    uuid: [
      { uuid: "b201b88e-b0d2-4e82-9ea8-d2d1e25b3bd0", version: 4 },
      { uuid: "75becbbb-ae68-4e1a-95b1-c2dfc7a5891a", version: 4 },
      { uuid: "3cffa9ad-00a9-4d7a-87f3-85626808444f", version: 4 },
    ],
    copyright: { year: "2020", url: "  https://fungenerators.com/random/uuid" },
  },
};

const PARSE_SAMPLE = {
  success: { total: 1 },
  contents: {
    uuid: [{ is_valid: true, uuid: "14cdb9b4-de01-3faa-aff5-65bc2f771745", version: 3 }],
    copyright: { year: "2020", url: "  https://fungenerators.com/random/uuid" },
  },
};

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      apiKey: headers.get(API_KEY_HEADER),
      accept: headers.get("accept"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every UUID operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /uuid");
    expect(keys).toContain("POST /uuid");
    expect(keys).toContain("GET /uuid/version/{version}");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every UUID operation with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(3);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /uuid");
    expect(keys).toContain("POST /uuid");
    expect(keys).toContain("GET /uuid/version/{version}");
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("uuid_generate")?.path).toBe("/uuid");
    expect(findTool("uuid_parse")?.method).toBe("POST");
    expect(findTool("uuid_generate_by_version")?.path).toBe("/uuid/version/{version}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("UuidClient", () => {
  test("generates UUIDs with an optional count", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.generateUuid({ count: 3 });

    expect(result.success?.total).toBe(3);
    expect(result.contents?.uuid?.length).toBe(3);
    expect(result.contents?.uuid?.[0]?.version).toBe(4);
    expect(result.contents?.copyright?.year).toBe("2020");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.apiKey).toBe("secret-key");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/uuid");
    expect(url.searchParams.get("count")).toBe("3");
  });

  test("omits count when it is not supplied", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.generateUuid();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("count")).toBe(false);
    expect(mock.calls[0]?.apiKey).toBeNull();
  });

  test("parses a UUID string via POST", async () => {
    const mock = makeFetch([jsonResponse(PARSE_SAMPLE)]);
    const client = new UuidClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.parseUuid({ uuidstr: "14cdb9b4-de01-3faa-aff5-65bc2f771745" });

    expect(result.contents?.uuid?.[0]?.is_valid).toBe(true);
    expect(result.contents?.uuid?.[0]?.version).toBe(3);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/uuid");
    expect(url.searchParams.get("uuidstr")).toBe("14cdb9b4-de01-3faa-aff5-65bc2f771745");
  });

  test("generates versioned UUIDs with type and text", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.generateUuidByVersion({ version: 5, count: 2, type: "dns", text: "example.com" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/uuid/version/5");
    expect(url.searchParams.get("count")).toBe("2");
    expect(url.searchParams.get("type")).toBe("dns");
    expect(url.searchParams.get("text")).toBe("example.com");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(GENERATE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.generateUuid({ count: 1 });

    expect(result.success?.total).toBe(3);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 502 and a 503 before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(PARSE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.parseUuid({ uuidstr: "abc" });

    expect(result.contents?.uuid?.[0]?.is_valid).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 401, message: "Unauthorized" } }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.generateUuid()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.parseUuid({ uuidstr: "abc" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects invalid arguments before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.generateUuid({ count: 0 })).rejects.toThrow("count must be between 1 and 100");
    await expect(client.generateUuid({ count: 2.5 })).rejects.toThrow("count must be an integer");
    await expect(client.generateUuidByVersion({ version: 9 })).rejects.toThrow(
      "version must be between 0 and 5"
    );
    await expect(client.parseUuid({ uuidstr: "   " })).rejects.toThrow(
      "uuidstr must be a non-empty string"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.generateUuid()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.generateUuid()).rejects.toThrow("Unsupported protocol: ftp:");
  });
});

describe("MCP tool handlers", () => {
  test("uuid_generate handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const tool = createGenerateUuidTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ count: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contents?.uuid?.length).toBe(3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/uuid");
    expect(url.searchParams.get("count")).toBe("3");
    expect(mock.calls[0]?.apiKey).toBe("k");
  });

  test("uuid_parse handler posts the uuid string", async () => {
    const mock = makeFetch([jsonResponse(PARSE_SAMPLE)]);
    const tool = createParseUuidTool({ fetch: mock.fetch });
    const result = await tool.handler({ uuidstr: "14cdb9b4-de01-3faa-aff5-65bc2f771745" });

    expect(result.contents?.uuid?.[0]?.version).toBe(3);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls.length).toBe(1);
  });

  test("uuid_generate_by_version handler forwards version, type and text", async () => {
    const mock = makeFetch([jsonResponse(GENERATE_SAMPLE)]);
    const tool = createGenerateUuidByVersionTool({ fetch: mock.fetch });
    const result = await tool.handler({ version: 3, type: "url", text: "https://example.com" });

    expect(result.success?.total).toBe(3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/uuid/version/3");
    expect(url.searchParams.get("type")).toBe("url");
    expect(url.searchParams.get("text")).toBe("https://example.com");
  });

  test("input schemas reject out-of-range and unknown properties", () => {
    expect(GenerateUuidInput.safeParse({ count: 0 }).success).toBe(false);
    expect(GenerateUuidInput.safeParse({ count: 1, extra: true }).success).toBe(false);
    expect(ParseUuidInput.safeParse({ uuidstr: "" }).success).toBe(false);
    expect(ParseUuidInput.safeParse({ uuidstr: 42 }).success).toBe(false);
    expect(GenerateUuidByVersionInput.safeParse({ version: 6 }).success).toBe(false);
    expect(GenerateUuidByVersionInput.safeParse({ version: 4, type: "bogus" }).success).toBe(false);
    expect(GenerateUuidByVersionInput.safeParse({ version: 4 }).success).toBe(true);
    expect(ParseUuidInput.safeParse({ uuidstr: "abc" }).success).toBe(true);
  });
});
