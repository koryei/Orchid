import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CityMatchClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { GetCityMatchInput, MCP_TOOLS, createGetCityMatchTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = { Code: "Success", Credits: "4821", Simkey: "SANFRANCISCO~CALIFORNIA" };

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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getcitymatch", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getcitymatch");
    expect(endpoint?.operationId).toBe("getcitymatch");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getcitymatch");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_city_match")?.path).toBe("/getcitymatch");
  });
});

describe("CityMatchClient", () => {
  test("sends license and city query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCityMatch({ license: "secret-key", city: "San Francisco" });

    expect(result.Simkey).toBe("SANFRANCISCO~CALIFORNIA");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getcitymatch");
    expect(url.searchParams.get("license")).toBe("secret-key");
    expect(url.searchParams.get("city")).toBe("San Francisco");
  });

  test("parses Code, Credits and Simkey from the payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new CityMatchClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getCityMatch({ license: "k", city: "SF" });

    expect(result.Code).toBe("Success");
    expect(result.Credits).toBe("4821");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getcitymatch?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCityMatch({ license: "k", city: "SF" });

    expect(result.Simkey).toBe("SANFRANCISCO~CALIFORNIA");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCityMatch({ license: "k", city: "SF" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCityMatch({ license: "k", city: "SF" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCityMatch({ license: "k", city: "SF" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCityMatch({ license: "", city: "SF" })).rejects.toThrow("license is required");
    await expect(client.getCityMatch({ license: "k", city: "" })).rejects.toThrow("city is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_city_match handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetCityMatchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", city: "San Francisco" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Simkey).toBe("SANFRANCISCO~CALIFORNIA");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("city")).toBe("San Francisco");
  });

  test("get_city_match schema rejects an empty license", () => {
    const parsed = GetCityMatchInput.safeParse({ license: "", city: "SF" });
    expect(parsed.success).toBe(false);
  });

  test("get_city_match schema rejects unknown properties", () => {
    const parsed = GetCityMatchInput.safeParse({ license: "k", city: "SF", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
