import { describe, expect, test } from "bun:test";
import {
  AddressMatchClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { GetAddressMatchInput, MCP_TOOLS, createGetAddressMatchTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Simkey: "ABC123XYZ",
  Code: "Success",
  Credits: "500",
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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getaddressmatch", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getaddressmatch");
    expect(endpoint?.operationId).toBe("getaddressmatch");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getaddressmatch");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_address_match")?.path).toBe("/getaddressmatch");
  });
});

describe("AddressMatchClient", () => {
  test("sends license and address query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAddressMatch({
      license: "secret-license",
      address: "100 Main Street, Springfield",
    });

    expect(result.Simkey).toBe("ABC123XYZ");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getaddressmatch");
    expect(url.searchParams.get("license")).toBe("secret-license");
    expect(url.searchParams.get("address")).toBe("100 Main Street, Springfield");
  });

  test("parses Code and Credits from the response payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new AddressMatchClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getAddressMatch({ license: "k", address: "a" });

    expect(result.Code).toBe("Success");
    expect(result.Credits).toBe("500");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getaddressmatch?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAddressMatch({ license: "k", address: "a" });

    expect(result.Simkey).toBe("ABC123XYZ");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAddressMatch({ license: "k", address: "a" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAddressMatch({ license: "k", address: "a" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAddressMatch({ license: "k", address: "a" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAddressMatch({ license: "", address: "a" })).rejects.toThrow("license is required");
    await expect(client.getAddressMatch({ license: "k", address: "" })).rejects.toThrow("address is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getAddressMatch({ license: "k", address: "a" })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    };
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.getAddressMatch({ license: "k", address: "a" })).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("get_address_match handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetAddressMatchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", address: "42 Elm St" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Simkey).toBe("ABC123XYZ");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("address")).toBe("42 Elm St");
  });

  test("get_address_match schema rejects an empty license", () => {
    const parsed = GetAddressMatchInput.safeParse({ license: "", address: "a" });
    expect(parsed.success).toBe(false);
  });

  test("get_address_match schema rejects unknown properties", () => {
    const parsed = GetAddressMatchInput.safeParse({ license: "k", address: "a", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
