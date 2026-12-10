import { describe, expect, test } from "bun:test";
import { ApiError, LexModelsV2Client, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const BASE = "https://models-v2-lex.us-east-1.amazonaws.com";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

type Responder = () => Response;

/** Build a fetch stub that records requests and answers with queued responders. */
function mockFetch(responders: readonly Responder[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const responder = responders[index] ?? responders[responders.length - 1];
    index += 1;
    if (!responder) {
      throw new Error("no queued response");
    }
    return responder();
  };
  return { fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Responder {
  return () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
}

function clientWith(fetch: FetchLike): LexModelsV2Client {
  return new LexModelsV2Client({ fetch, baseDelayMs: 1, timeoutMs: 500 });
}

describe("SDK endpoint manifest", () => {
  test("covers every operation exactly once with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(92);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const pairs = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(pairs.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BatchCreateCustomVocabularyItem");
    expect(SDK_ENDPOINTS[SDK_ENDPOINTS.length - 1]?.operationId).toBe("UntagResource");
  });
});

describe("LexModelsV2Client", () => {
  test("describeBot issues a GET with the expanded path", async () => {
    const mock = mockFetch([json({ botId: "ABCDEFGHIJ", botName: "pizza" })]);
    const client = clientWith(mock.fetch);
    const result = await client.describeBot({ botId: "ABCDEFGHIJ" });

    expect(result).toEqual({ botId: "ABCDEFGHIJ", botName: "pizza" });
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url.href).toBe(`${BASE}/bots/ABCDEFGHIJ/`);
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBot sends the JSON body with a content type header", async () => {
    const mock = mockFetch([json({ botId: "ABCDEFGHIJ" }, 202)]);
    const client = clientWith(mock.fetch);
    const payload = { botName: "pizza", roleArn: "arn:aws:iam::123456789012:role/lex", idleSessionTTLInSeconds: 300 };
    await client.createBot({ body: payload });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.url.pathname).toBe("/bots/");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("listIntents forwards query parameters alongside the body", async () => {
    const mock = mockFetch([json({ intentSummaries: [] })]);
    const client = clientWith(mock.fetch);
    await client.listIntents(
      { botId: "ABCDEFGHIJ", botVersion: "DRAFT", localeId: "en_US" },
      { query: { maxResults: "5", nextToken: "abc" }, body: {} }
    );

    const url = mock.calls[0]?.url;
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url?.pathname).toBe("/bots/ABCDEFGHIJ/botversions/DRAFT/botlocales/en_US/intents/");
    expect(url?.searchParams.get("maxResults")).toBe("5");
    expect(url?.searchParams.get("nextToken")).toBe("abc");
  });

  test("untagResource drops the fragment marker and repeats array query values", async () => {
    const mock = mockFetch([json({})]);
    const client = clientWith(mock.fetch);
    await client.untagResource(
      { resourceARN: "arn:aws:lex:us-east-1:123456789012:bot:ABCDEFGHIJ" },
      { tagKeys: ["team", "env"] }
    );

    const url = mock.calls[0]?.url;
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url?.hash).toBe("");
    expect(url?.pathname).toBe("/tags/arn%3Aaws%3Alex%3Aus-east-1%3A123456789012%3Abot%3AABCDEFGHIJ");
    expect(url?.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
  });

  test("retries a 429 response and honours Retry-After before succeeding", async () => {
    const mock = mockFetch([json({ message: "slow down" }, 429, { "Retry-After": "1" }), json({ botId: "ABCDEFGHIJ" })]);
    const client = clientWith(mock.fetch);
    const result = await client.describeBot({ botId: "ABCDEFGHIJ" });

    expect(result).toEqual({ botId: "ABCDEFGHIJ" });
    expect(mock.calls).toHaveLength(2);
  });

  test("throws ApiError once retries are exhausted on a 503", async () => {
    const mock = mockFetch([json({ message: "unavailable" }, 503)]);
    const client = clientWith(mock.fetch);

    await expect(client.describeBot({ botId: "ABCDEFGHIJ" })).rejects.toBeInstanceOf(ApiError);
    await expect(client.describeBot({ botId: "ABCDEFGHIJ" })).rejects.toMatchObject({ status: 503 });
    expect(mock.calls).toHaveLength(6);
  });

  test("does not retry a non-retryable 400 response", async () => {
    const mock = mockFetch([json({ message: "bad request" }, 400)]);
    const client = clientWith(mock.fetch);
    await expect(client.describeBot({ botId: "ABCDEFGHIJ" })).rejects.toMatchObject({ status: 400 });
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects path traversal payloads before any request is made", async () => {
    const mock = mockFetch([json({})]);
    const client = clientWith(mock.fetch);
    await expect(client.describeBot({ botId: "../secrets" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls).toHaveLength(0);
  });

  test("blocks CRLF header injection", async () => {
    const mock = mockFetch([json({})]);
    const client = clientWith(mock.fetch);
    await expect(
      client.describeBot({ botId: "ABCDEFGHIJ" }, { headers: { "X-Test": "value\r\nX-Evil: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("createClient returns a client with the default regional base URL", () => {
    const client = createClient({ region: "eu-west-1" });
    expect(client.baseUrl).toBe("https://models-v2-lex.eu-west-1.amazonaws.com");
    expect(client.region).toBe("eu-west-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with method, path, schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const mcpPairs = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const sdkPairs = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(mcpPairs).toEqual(sdkPairs);
  });

  test("callTool dispatches through the SDK and returns the JSON payload", async () => {
    const mock = mockFetch([json({ botId: "ABCDEFGHIJ", botName: "pizza" })]);
    const server = createMcpServer(clientWith(mock.fetch));
    const result = await server.callTool("describe_bot", { botId: "ABCDEFGHIJ" });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ botId: "ABCDEFGHIJ", botName: "pizza" });
    expect(mock.calls[0]?.url.href).toBe(`${BASE}/bots/ABCDEFGHIJ/`);
  });

  test("callTool validates input against the strict Zod schema", async () => {
    const mock = mockFetch([json({})]);
    const server = createMcpServer(clientWith(mock.fetch));
    const missing = await server.callTool("describe_bot", {});
    const extra = await server.callTool("describe_bot", { botId: "ABCDEFGHIJ", rogue: true });

    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain("botId");
    expect(extra.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("callTool reports API errors as isError results", async () => {
    const mock = mockFetch([json({ message: "not found" }, 404)]);
    const server = createMcpServer(clientWith(mock.fetch));
    const result = await server.callTool("describe_bot", { botId: "ABCDEFGHIJ" });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404");
  });

  test("callTool rejects an unknown tool name", async () => {
    const server = createMcpServer(clientWith(mockFetch([json({})]).fetch));
    const result = await server.callTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools returns the catalogue with descriptions and schemas", () => {
    const server = createMcpServer(clientWith(mockFetch([json({})]).fetch));
    const listings = server.listTools();
    expect(listings.length).toBe(92);
    for (const listing of listings) {
      expect(listing.description.length).toBeGreaterThan(10);
      expect(typeof listing.inputSchema.safeParse).toBe("function");
    }
    expect(server.name).toBe("apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi");
    expect(server.version).toBe("2020-08-07");
  });
});
