import { describe, expect, test } from "bun:test";
import { ApiError, ApodClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { GetApodInput, MCP_TOOLS, createGetApodTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = [
  {
    date: "2019-03-28",
    explanation: "What's happening in the center of nearby spiral galaxy M77?",
    hdurl: "https://apod.nasa.gov/apod/image/1903/m77_hubble_960.jpg",
    media_type: "image",
    service_version: "v1",
    title: "Messier 77",
    url: "https://apod.nasa.gov/apod/image/1903/m77_hubble_960.jpg",
    copyright: "NASA, ESA, Hubble",
    concept_tags: ["galaxy", "spiral", "hubble"],
  },
];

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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /apod", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/apod");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/apod");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_apod")?.path).toBe("/apod");
  });
});

describe("ApodClient", () => {
  test("sends query parameters for api_key, date and hd", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getApod({ apiKey: "secret-key", date: "2019-03-28", hd: true });

    expect(result[0]?.title).toBe("Messier 77");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nasa.gov");
    expect(url.pathname).toBe("/planetary/apod");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(url.searchParams.get("date")).toBe("2019-03-28");
    expect(url.searchParams.get("hd")).toBe("true");
  });

  test("omits optional query parameters when not supplied", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new ApodClient({ fetch: mock.fetch, baseUrl: "https://example.test/planetary" });
    const result = await client.getApod({ apiKey: "k" });

    expect(result[0]?.media_type).toBe("image");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/planetary/apod");
    expect(url.searchParams.has("date")).toBe(false);
    expect(url.searchParams.has("hd")).toBe(false);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getApod({ apiKey: "k" });

    expect(result[0]?.date).toBe("2019-03-28");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getApod({ apiKey: "k" });

    expect(result[0]?.service_version).toBe("v1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "Date must be between Jun 16, 1995 and Mar 28, 2019." }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getApod({ apiKey: "k", date: "1800-01-01" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getApod({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getApod({ apiKey: "" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsafe base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getApod({ apiKey: "k" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection attempt", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getApod({ apiKey: "k" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_apod handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetApodTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", date: "2019-03-28" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.title).toBe("Messier 77");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("date")).toBe("2019-03-28");
  });

  test("get_apod schema rejects an empty api key", () => {
    const parsed = GetApodInput.safeParse({ apiKey: "" });
    expect(parsed.success).toBe(false);
  });

  test("get_apod schema rejects unknown properties", () => {
    const parsed = GetApodInput.safeParse({ apiKey: "k", unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("get_apod schema rejects a malformed date", () => {
    const parsed = GetApodInput.safeParse({ apiKey: "k", date: "28/03/2019" });
    expect(parsed.success).toBe(false);
  });
});
