import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StateDataClient,
  createClient,
} from "../src/client.js";
import {
  GetStateAbbreviationInput,
  MCP_TOOLS,
  createGetStateAbbreviationTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  State: "California",
  Abbreviation: "CA",
  Code: "Success",
  Credits: "988",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getstateabbreviation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getstateabbreviation");
    expect(endpoint?.operationId).toBe("getstateabbreviation");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "GET" && entry.path === "/getstateabbreviation"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_state_abbreviation")?.path).toBe("/getstateabbreviation");
  });
});

describe("StateDataClient", () => {
  test("sends license and state query parameters to the documented path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getStateAbbreviation({ license: "test-key", state: "California" });

    expect(result.Abbreviation).toBe("CA");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getstateabbreviation");
    expect(url.searchParams.get("license")).toBe("test-key");
    expect(url.searchParams.get("state")).toBe("California");
  });

  test("parses the full standardization payload and honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new StateDataClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getStateAbbreviation({ license: "k", state: "California" });

    expect(result.State).toBe("California");
    expect(result.Code).toBe("Success");
    expect(result.Credits).toBe("988");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getstateabbreviation?");
  });

  test("encodes special characters in the state name", async () => {
    const mock = makeFetch([jsonResponse({ State: "New Brunswick", Abbreviation: "NB" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getStateAbbreviation({ license: "k", state: "New Brunswick & region" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("state")).toBe("New Brunswick & region");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ Code: "Rate limit" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getStateAbbreviation({ license: "k", state: "California" });

    expect(result.Abbreviation).toBe("CA");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getStateAbbreviation({ license: "k", state: "California" });

    expect(result.State).toBe("California");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ Code: "Invalid key" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getStateAbbreviation({ license: "k", state: "California" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getStateAbbreviation({ license: "k", state: "California" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getStateAbbreviation({ license: "", state: "California" })).rejects.toThrow(
      "license is required"
    );
    await expect(client.getStateAbbreviation({ license: "k", state: "" })).rejects.toThrow(
      "state is required"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_state_abbreviation handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetStateAbbreviationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", state: "California" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Abbreviation).toBe("CA");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("state")).toBe("California");
    expect(url.searchParams.get("license")).toBe("k");
  });

  test("schema rejects an empty license", () => {
    const parsed = GetStateAbbreviationInput.safeParse({ license: "", state: "California" });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects unknown properties", () => {
    const parsed = GetStateAbbreviationInput.safeParse({
      license: "k",
      state: "California",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
