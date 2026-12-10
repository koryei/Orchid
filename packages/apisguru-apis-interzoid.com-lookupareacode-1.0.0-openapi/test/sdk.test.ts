import { describe, expect, test } from "bun:test";
import { ApiError, AreaCodeClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { GetAreaCodeInput, MCP_TOOLS, createGetAreaCodeTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  AreaCode: "415",
  PrimaryCity: "San Francisco",
  Locale: "California",
  Abbreviation: "CA",
  Code: "200",
  Credits: "999",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getareacode", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getareacode");
    expect(endpoint?.operationId).toBe("getareacode");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getareacode");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_area_code")?.operationId).toBe("getareacode");
  });
});

describe("AreaCodeClient", () => {
  test("sends license and areacode query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAreaCode({ license: "secret-license", areacode: "415" });

    expect(result.PrimaryCity).toBe("San Francisco");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getareacode");
    expect(url.searchParams.get("license")).toBe("secret-license");
    expect(url.searchParams.get("areacode")).toBe("415");
  });

  test("honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new AreaCodeClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getAreaCode({ license: "k", areacode: "212" });

    expect(result.Abbreviation).toBe("CA");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getareacode?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAreaCode({ license: "k", areacode: "415" });

    expect(result.AreaCode).toBe("415");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAreaCode({ license: "k", areacode: "415" });

    expect(result.Credits).toBe("999");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "area code not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAreaCode({ license: "k", areacode: "000" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 403 invalid license", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getAreaCode({ license: "bad", areacode: "415" });
      throw new Error("expected a rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(403);
    }
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAreaCode({ license: "k", areacode: "415" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAreaCode({ license: "", areacode: "415" })).rejects.toThrow("license is required");
    await expect(client.getAreaCode({ license: "k", areacode: "" })).rejects.toThrow("areacode is required");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hanging = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    };
    const client = createClient({
      fetch: hanging as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(client.getAreaCode({ license: "k", areacode: "415" })).rejects.toThrow("aborted");
  });

  test("blocks header injection via CRLF in custom headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getAreaCode({ license: "k", areacode: "415" })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-HTTP base URLs", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAreaCode({ license: "k", areacode: "415" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("get_area_code handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetAreaCodeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", areacode: "415" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Locale).toBe("California");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("areacode")).toBe("415");
  });

  test("get_area_code schema rejects empty values and unknown properties", () => {
    expect(GetAreaCodeInput.safeParse({ license: "", areacode: "415" }).success).toBe(false);
    expect(GetAreaCodeInput.safeParse({ license: "k", areacode: "" }).success).toBe(false);
    expect(GetAreaCodeInput.safeParse({ license: "k", areacode: "415", extra: true }).success).toBe(false);
    expect(GetAreaCodeInput.safeParse({ license: "k", areacode: "415" }).success).toBe(true);
  });
});
