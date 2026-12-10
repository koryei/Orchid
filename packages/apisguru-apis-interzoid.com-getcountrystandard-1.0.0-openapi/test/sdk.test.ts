import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CountryStandardClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetCountryStandardInput,
  MCP_TOOLS,
  createGetCountryStandardTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Code: "Success",
  CountryStandard: "United States of America",
  Credits: "987",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getcountrystandard", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getcountrystandard");
    expect(endpoint?.operationId).toBe("getcountrystandard");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getcountrystandard");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_country_standard")?.path).toBe("/getcountrystandard");
  });
});

describe("CountryStandardClient", () => {
  test("sends license and country query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCountryStandard({ license: "lic-key", country: "USA" });

    expect(result.CountryStandard).toBe("United States of America");
    expect(result.Code).toBe("Success");
    expect(result.Credits).toBe("987");

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getcountrystandard");
    expect(url.searchParams.get("license")).toBe("lic-key");
    expect(url.searchParams.get("country")).toBe("USA");
  });

  test("honors a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new CountryStandardClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.getCountryStandard({ license: "k", country: "France" });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/getcountrystandard?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCountryStandard({ license: "k", country: "USA" });

    expect(result.CountryStandard).toBe("United States of America");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCountryStandard({ license: "k", country: "USA" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCountryStandard({ license: "k", country: "USA" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCountryStandard({ license: "k", country: "USA" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCountryStandard({ license: "", country: "USA" })).rejects.toThrow(
      "license is required"
    );
    await expect(client.getCountryStandard({ license: "k", country: "" })).rejects.toThrow(
      "country is required"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_country_standard handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetCountryStandardTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", country: "United States" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.CountryStandard).toBe("United States of America");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("country")).toBe("United States");
  });

  test("get_country_standard schema rejects an empty country", () => {
    const parsed = GetCountryStandardInput.safeParse({ license: "k", country: "" });
    expect(parsed.success).toBe(false);
  });

  test("get_country_standard schema rejects unknown properties", () => {
    const parsed = GetCountryStandardInput.safeParse({ license: "k", country: "USA", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
