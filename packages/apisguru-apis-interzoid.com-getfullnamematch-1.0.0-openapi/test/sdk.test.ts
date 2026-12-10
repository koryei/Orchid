import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FullNameMatchClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetFullNameMatchInput,
  MCP_TOOLS,
  createGetFullNameMatchTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = { Code: "Success", Credits: "990", Simkey: "MARTIN-SMITH-8F3A" };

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getfullnamematch", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getfullnamematch");
    expect(endpoint?.operationId).toBe("getfullnamematch");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getfullnamematch");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_full_name_match_similarity_key")?.path).toBe("/getfullnamematch");
  });
});

describe("FullNameMatchClient", () => {
  test("sends license and fullname query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getFullNameMatch({ license: "abc123", fullname: "Martin Smith" });

    expect(result.Simkey).toBe("MARTIN-SMITH-8F3A");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getfullnamematch");
    expect(url.searchParams.get("license")).toBe("abc123");
    expect(url.searchParams.get("fullname")).toBe("Martin Smith");
  });

  test("parses Code, Credits and Simkey from the payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new FullNameMatchClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getFullNameMatch({ license: "k", fullname: "Ada Lovelace" });

    expect(result.Code).toBe("Success");
    expect(result.Credits).toBe("990");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getfullnamematch?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getFullNameMatch({ license: "k", fullname: "Jane Doe" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getFullNameMatch({ license: "k", fullname: "Jane Doe" });

    expect(result.Simkey).toBe("MARTIN-SMITH-8F3A");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getFullNameMatch({ license: "bad", fullname: "Jane Doe" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 402 credits exhausted response", async () => {
    const mock = makeFetch([jsonResponse({ error: "credits exhausted" }, 402)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getFullNameMatch({ license: "k", fullname: "Jane Doe" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getFullNameMatch({ license: "k", fullname: "Jane Doe" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getFullNameMatch({ license: "", fullname: "Jane" })).rejects.toThrow(
      "license is required"
    );
    await expect(client.getFullNameMatch({ license: "k", fullname: "" })).rejects.toThrow(
      "fullname is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(
      client.getFullNameMatch({ license: "k", fullname: "Jane Doe" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_full_name_match_similarity_key validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetFullNameMatchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", fullname: "Martin Smith" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Simkey).toBe("MARTIN-SMITH-8F3A");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("fullname")).toBe("Martin Smith");
  });

  test("schema rejects an empty license key", () => {
    const parsed = GetFullNameMatchInput.safeParse({ license: "", fullname: "Jane Doe" });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects unknown properties", () => {
    const parsed = GetFullNameMatchInput.safeParse({
      license: "k",
      fullname: "Jane Doe",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
