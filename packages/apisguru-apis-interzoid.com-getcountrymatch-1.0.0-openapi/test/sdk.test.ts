import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CountryMatchClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createGetCountryMatchTool, findTool, GetCountryMatchInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Code: "Success",
  Credits: "987",
  Simkey: "u5t8r3y1q0",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getcountrymatch", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getcountrymatch");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getcountrymatch");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_country_match")?.path).toBe("/getcountrymatch");
  });
});

describe("CountryMatchClient", () => {
  test("sends license and country query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCountryMatch({ license: "secret-key", country: "United States" });

    expect(result.Simkey).toBe("u5t8r3y1q0");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getcountrymatch");
    expect(url.searchParams.get("license")).toBe("secret-key");
    expect(url.searchParams.get("country")).toBe("United States");
  });

  test("parses the full similarity key payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new CountryMatchClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getCountryMatch({ license: "k", country: "Brazil" });

    expect(result.Code).toBe("Success");
    expect(result.Credits).toBe("987");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getcountrymatch?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCountryMatch({ license: "k", country: "Chile" });

    expect(result.Simkey).toBe("u5t8r3y1q0");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCountryMatch({ license: "k", country: "Japan" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCountryMatch({ license: "k", country: "Peru" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCountryMatch({ license: "k", country: "Kenya" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing license before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCountryMatch({ license: "", country: "Italy" })).rejects.toThrow("license is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing country before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCountryMatch({ license: "k", country: "" })).rejects.toThrow("country is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_country_match handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetCountryMatchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", country: "Germany" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Credits).toBe("987");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("country")).toBe("Germany");
  });

  test("get_country_match schema rejects an empty license", () => {
    const parsed = GetCountryMatchInput.safeParse({ license: "", country: "Spain" });
    expect(parsed.success).toBe(false);
  });

  test("get_country_match schema rejects unknown properties", () => {
    const parsed = GetCountryMatchInput.safeParse({ license: "k", country: "Spain", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
