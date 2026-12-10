import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TruAnonClient,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  MemberParamsInput,
  createGetProfileTool,
  createGetTokenTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const PROFILE = {
  id: "john_doe",
  service: "securecannabisalliance",
  status: "verified",
  active: true,
};

const TOKEN = {
  id: "qjgblv72bzzio",
  type: "Proof",
  active: true,
  name: "New Proof",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers ?? {}),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /api/get_profile", "GET /api/request_token"]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId).sort()).toEqual(["getProfile", "getToken"]);
  });

  test("MCP_TOOLS covers both OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_profile")?.path).toBe("/api/get_profile");
    expect(findTool("get_token")?.path).toBe("/api/request_token");
  });
});

describe("TruAnonClient", () => {
  test("getProfile sends id and service query parameters", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getProfile({ id: "john_doe", service: "securecannabisalliance" });

    expect(result.id).toBe("john_doe");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://staging.truanon.com");
    expect(url.pathname).toBe("/api/get_profile");
    expect(url.searchParams.get("id")).toBe("john_doe");
    expect(url.searchParams.get("service")).toBe("securecannabisalliance");
  });

  test("getToken targets /api/request_token on a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(TOKEN)]);
    const client = new TruAnonClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getToken({ id: "john_doe", service: "svc" });

    expect(result.type).toBe("Proof");
    expect(result.active).toBe(true);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/api/request_token?");
  });

  test("forwards the private token as a bearer authorization header", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch, privateToken: "private-token-value" });
    await client.getProfile({ id: "a", service: "b" });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer private-token-value");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PROFILE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getProfile({ id: "john_doe", service: "svc" });

    expect(result.status).toBe("verified");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(TOKEN),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getToken({ id: "john_doe", service: "svc" });

    expect(result.id).toBe("qjgblv72bzzio");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProfile({ id: "a", service: "b" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getToken({ id: "a", service: "b" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getProfile({ id: "", service: "svc" })).rejects.toThrow("id is required");
    await expect(client.getToken({ id: "a", service: "" })).rejects.toThrow("service is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks a base URL whose origin cannot be preserved", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.getProfile({ id: "a", service: "b" })).rejects.toThrow(
      "Unsupported protocol: ftp:"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });

    await expect(client.getProfile({ id: "a", service: "b" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_profile handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const tool = createGetProfileTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: "john_doe", service: "svc" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.id).toBe("john_doe");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("id")).toBe("john_doe");
  });

  test("get_token handler returns the proof token payload", async () => {
    const mock = makeFetch([jsonResponse(TOKEN)]);
    const tool = createGetTokenTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: "john_doe", service: "svc" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.type).toBe("Proof");
    expect(mock.calls.length).toBe(1);
  });

  test("member params schema rejects an empty id", () => {
    expect(MemberParamsInput.safeParse({ id: "", service: "svc" }).success).toBe(false);
  });

  test("member params schema rejects unknown properties", () => {
    expect(MemberParamsInput.safeParse({ id: "a", service: "b", extra: true }).success).toBe(false);
  });
});
