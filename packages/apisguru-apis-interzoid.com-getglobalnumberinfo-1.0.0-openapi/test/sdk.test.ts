import { describe, expect, test } from "bun:test";
import { ApiError, GlobalNumberInfoClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { GetGlobalNumberInfoInput, MCP_TOOLS, createGetGlobalNumberInfoTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Code: "Success",
  Credits: "12",
  Country: "United States",
  Region: "Washington",
  PrimaryCity: "Seattle",
  PrimaryLanguage: "English",
  Language2: "Spanish",
  Language3: "Chinese",
  Mobile: "false",
  Wealth: "5",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getglobalnumberinfo", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getglobalnumberinfo");
    expect(endpoint?.operationId).toBe("getglobalnumberinfo");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getglobalnumberinfo");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_global_number_info")?.path).toBe("/getglobalnumberinfo");
  });
});

describe("GlobalNumberInfoClient", () => {
  test("sends license and intlnumber query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getGlobalNumberInfo({ license: "secret-license", intlnumber: "12066907700" });

    expect(result.PrimaryCity).toBe("Seattle");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getglobalnumberinfo");
    expect(url.searchParams.get("license")).toBe("secret-license");
    expect(url.searchParams.get("intlnumber")).toBe("12066907700");
  });

  test("parses the full demographic payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new GlobalNumberInfoClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getGlobalNumberInfo({ license: "k", intlnumber: "4930901820" });

    expect(result.Country).toBe("United States");
    expect(result.Region).toBe("Washington");
    expect(result.PrimaryLanguage).toBe("English");
    expect(result.Language2).toBe("Spanish");
    expect(result.Mobile).toBe("false");
    expect(result.Wealth).toBe("5");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getglobalnumberinfo?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getGlobalNumberInfo({ license: "k", intlnumber: "12066907700" });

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
    const result = await client.getGlobalNumberInfo({ license: "k", intlnumber: "12066907700" });

    expect(result.PrimaryCity).toBe("Seattle");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license API key" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getGlobalNumberInfo({ license: "k", intlnumber: "1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getGlobalNumberInfo({ license: "k", intlnumber: "1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing license before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getGlobalNumberInfo({ license: "", intlnumber: "1" })).rejects.toThrow("license is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing international number before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getGlobalNumberInfo({ license: "k", intlnumber: "" })).rejects.toThrow(
      "intlnumber is required"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_global_number_info handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetGlobalNumberInfoTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", intlnumber: "12066907700" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Country).toBe("United States");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("intlnumber")).toBe("12066907700");
  });

  test("schema rejects an empty license", () => {
    const parsed = GetGlobalNumberInfoInput.safeParse({ license: "", intlnumber: "12066907700" });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects unknown properties", () => {
    const parsed = GetGlobalNumberInfoInput.safeParse({
      license: "k",
      intlnumber: "12066907700",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
