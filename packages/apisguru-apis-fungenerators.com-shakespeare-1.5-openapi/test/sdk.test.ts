import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const INSULT_BODY = {
  success: { total: 2, limit: 2 },
  contents: { taunts: ["Thou cockered mammet!", "Thou saucy moldwarp!"] },
  copyright: "https://fungenerators.com/",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /shakespeare/generate/insult",
      "GET /shakespeare/generate/lorem-ipsum",
      "GET /shakespeare/generate/name",
      "GET /shakespeare/quote",
      "GET /shakespeare/translate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("generateInsult forwards the limit query and the API secret header", async () => {
    const { fetch, calls } = mockFetch(() => json(INSULT_BODY));
    const client = new OrchidClient({ fetch, apiSecret: "secret-value" });
    const result = await client.generateInsult({ limit: 2 });
    expect(result.contents?.taunts).toEqual(["Thou cockered mammet!", "Thou saucy moldwarp!"]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/shakespeare/generate/insult");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
  });

  test("generateLoremIpsum sends type and limit", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { "lorem-ipsum": "[\"a\",\"b\"]" } }));
    const client = createClient({ fetch });
    const result = await client.generateLoremIpsum({ type: "words", limit: 5 });
    expect(result.contents?.["lorem-ipsum"]).toBe("[\"a\",\"b\"]");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/shakespeare/generate/lorem-ipsum");
    expect(url.searchParams.get("type")).toBe("words");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("generateName sends variation and decodes names", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1, limit: 1 }, contents: { variation: "female", names: ["Viola"] } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.generateName({ variation: "female", limit: 1 });
    expect(result.contents?.names).toEqual(["Viola"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/shakespeare/generate/name");
    expect(url.searchParams.get("variation")).toBe("female");
  });

  test("getQuote returns the quote payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { quote: "To be or not to be", author: "William Shakespeare" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getQuote();
    expect(result.contents?.author).toBe("William Shakespeare");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/shakespeare/quote");
  });

  test("translate requires text and encodes it", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ contents: { translated: "What he did doth englut", text: "What he ate made him die" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.translate({ text: "What he ate made him die" });
    expect(result.contents?.translated).toBe("What he did doth englut");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("text")).toBe("What he ate made him die");
    await expect(client.translate({ text: "" })).rejects.toThrow("non-empty text");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json(INSULT_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.generateInsult()).resolves.toEqual(INSULT_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getQuote().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorized", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getQuote()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getQuote()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getQuote({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/shakespeare/quote")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, apiSecret: "bad\r\nvalue" });
    expect(() => injected.getQuote()).toThrow("CRLF");
  });

  test("rejects invalid numeric limits", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.generateInsult({ limit: -1 })).rejects.toThrow("Invalid numeric parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /shakespeare/generate/insult",
      "GET /shakespeare/generate/lorem-ipsum",
      "GET /shakespeare/generate/name",
      "GET /shakespeare/quote",
      "GET /shakespeare/translate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_quote handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ contents: { quote: "All the world's a stage" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_quote");
    if (!tool) {
      throw new Error("get_quote tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"contents\":{\"quote\":\"All the world's a stage\"}}");
  });

  test("translate handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch((url) =>
      url.searchParams.get("text") === "hello"
        ? json({ contents: { translated: "Hark", text: "hello" } })
        : json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate", { text: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("translate", { text: "hello" });
    expect(ok.isError).toBeUndefined();
    const failure = await server.callTool("translate", { text: "nope" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("generate_name rejects unknown variations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("generate_name", { variation: "robot" });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
