import { describe, expect, test } from "bun:test";
import { ApiError, ArespassClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { AboutInput, EcInput, MCP_TOOLS, createAboutTool, createEcTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const ABOUT_SAMPLE = {
  apiVersion: { majorNumber: 1, minorNumber: 0 },
  apiReleaseDateIso8601: "2021-02-01",
  availableLanguagesIso639_1: "de,en,es,fr,it,pt",
};

const EC_SAMPLE = {
  apiVersion: "1.0",
  requestId: "abcd1234",
  requestTimestamp: 1612137600000,
  password: "P@ssw0rd!",
  passwordLength: 9,
  l33tPassword: "Password!",
  detectedKeyboard: "QWERTY",
  entropy: 42.5,
  idealEntropy: 61.2,
  efficiency: 0.69,
  penalty: 0.25,
  nonUniformEntropyDistributionPenalty: 0.9,
  summary: ["This password is weak."],
  words: [{ char: "P", l33tchar: "P", penalty: 0.25 }],
  numberSequence: [{ char: "0", l33tchar: "o", penalty: 0.5 }],
  alphabetSequence: [{ char: "a", l33tchar: "a", penalty: 0.75 }],
  keyboardSequence: [{ char: "s", l33tchar: "s", penalty: 1 }],
  repeatedChars: [{ char: "s", l33tchar: "s", penalty: 0.5 }],
  total: [{ char: "P", l33tchar: "P", penalty: 0.25 }],
  entropyDistribution: [{ char: "P", l33tchar: "P", percentage: 11.1 }],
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /about and GET /ec", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /about", "GET /ec"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
    }

    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(["GET /about", "GET /ec"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_about")?.path).toBe("/about");
    expect(findTool("get_entropy_calculator")?.path).toBe("/ec");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("ArespassClient", () => {
  test("getAbout sends outputFormat and parses the metadata", async () => {
    const mock = makeFetch([jsonResponse(ABOUT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const about = await client.getAbout({ outputFormat: "json" });

    expect(about.apiVersion?.majorNumber).toBe(1);
    expect(about.availableLanguagesIso639_1).toBe("de,en,es,fr,it,pt");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://arespass.net");
    expect(url.pathname).toBe("/v1.0/about");
    expect(url.searchParams.get("outputFormat")).toBe("json");
  });

  test("getAbout omits outputFormat when not provided", async () => {
    const mock = makeFetch([jsonResponse(ABOUT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1.0" });
    await client.getAbout();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("outputFormat")).toBe(false);
    expect(url.pathname).toBe("/v1.0/about");
  });

  test("getEntropyCalculator sends password, penalty and reqId", async () => {
    const mock = makeFetch([jsonResponse(EC_SAMPLE)]);
    const client = new ArespassClient({ fetch: mock.fetch });
    const analysis = await client.getEntropyCalculator({
      password: "P@ssw0rd!",
      penalty: 0.33,
      reqId: "abcd1234",
      outputFormat: "yaml",
    });

    expect(analysis.entropy).toBe(42.5);
    expect(analysis.detectedKeyboard).toBe("QWERTY");
    expect(analysis.words?.[0]?.penalty).toBe(0.25);
    expect(analysis.entropyDistribution?.[0]?.percentage).toBe(11.1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/ec");
    expect(url.searchParams.get("password")).toBe("P@ssw0rd!");
    expect(url.searchParams.get("penalty")).toBe("0.33");
    expect(url.searchParams.get("reqId")).toBe("abcd1234");
    expect(url.searchParams.get("outputFormat")).toBe("yaml");
  });

  test("rejects a password shorter than four characters before requesting", async () => {
    const mock = makeFetch([jsonResponse(EC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getEntropyCalculator({ password: "abc" })).rejects.toThrow(
      "password must be at least 4 characters"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an out of range penalty", async () => {
    const mock = makeFetch([jsonResponse(EC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getEntropyCalculator({ password: "abcd", penalty: 1.5 })).rejects.toThrow(
      "penalty must be a number in the range [0, 1]"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(EC_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const analysis = await client.getEntropyCalculator({ password: "abcd1234" });

    expect(analysis.requestId).toBe("abcd1234");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(ABOUT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const about = await client.getAbout();

    expect(about.apiReleaseDateIso8601).toBe("2021-02-01");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAbout()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAbout()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(ABOUT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getAbout()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_about handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(ABOUT_SAMPLE)]);
    const tool = createAboutTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ outputFormat: "json" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.apiVersion?.minorNumber).toBe(0);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("outputFormat")).toBe("json");
  });

  test("get_entropy_calculator handler forwards password and reqId", async () => {
    const mock = makeFetch([jsonResponse(EC_SAMPLE)]);
    const tool = createEcTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ password: "correcthorse", reqId: "abcdef12" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.efficiency).toBe(0.69);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("password")).toBe("correcthorse");
    expect(url.searchParams.get("reqId")).toBe("abcdef12");
  });

  test("get_entropy_calculator schema rejects a short password", () => {
    expect(EcInput.safeParse({ password: "abc" }).success).toBe(false);
  });

  test("get_entropy_calculator schema rejects an invalid reqId", () => {
    expect(EcInput.safeParse({ password: "abcd1234", reqId: "short" }).success).toBe(false);
  });

  test("schemas reject unknown properties", () => {
    expect(AboutInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(EcInput.safeParse({ password: "abcd1234", unexpected: true }).success).toBe(false);
  });
});
