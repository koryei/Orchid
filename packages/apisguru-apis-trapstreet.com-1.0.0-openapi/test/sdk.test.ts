import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrapStreetClient,
  createClient,
} from "../src/client.js";
import {
  GetAddressInput,
  MCP_TOOLS,
  createGetAddressTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = { description: "1600 Amphitheatre Parkway, Mountain View", trap: false };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /{address}", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/{address}");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/{address}");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_address")?.path).toBe("/{address}");
  });
});

describe("TrapStreetClient", () => {
  test("encodes the address as a path segment", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAddress({ address: "1 Trap Street/London" });

    expect(result.trap).toBe(false);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.trapstreet.com");
    expect(url.pathname).toBe("/1%20Trap%20Street%2FLondon");
  });

  test("parses a trap response", async () => {
    const mock = makeFetch([jsonResponse({ description: "Nowhere Road", trap: true })]);
    const client = new TrapStreetClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getAddress({ address: "Nowhere Road" });

    expect(result.trap).toBe(true);
    expect(result.description).toBe("Nowhere Road");
    expect(mock.calls[0]?.url).toBe("https://example.test/Nowhere%20Road");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAddress({ address: "a" });

    expect(result.description).toBe(SAMPLE.description);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ trap: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAddress({ address: "b" });

    expect(result.trap).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAddress({ address: "c" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAddress({ address: "d" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty address before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAddress({ address: "" })).rejects.toThrow("address is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in the address", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAddress({ address: "a\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_address handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetAddressTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ address: "221B Baker Street" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.description).toBe(SAMPLE.description);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/221B%20Baker%20Street");
  });

  test("get_address schema rejects an empty address", () => {
    expect(GetAddressInput.safeParse({ address: "" }).success).toBe(false);
  });

  test("get_address schema rejects unknown properties", () => {
    expect(GetAddressInput.safeParse({ address: "x", unexpected: true }).success).toBe(false);
  });
});
