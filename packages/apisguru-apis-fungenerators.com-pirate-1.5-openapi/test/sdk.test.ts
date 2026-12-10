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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /pirate/generate/insult",
      "GET /pirate/generate/lorem-ipsum",
      "GET /pirate/generate/name",
      "GET /pirate/translate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("generateInsult hits /pirate/generate/insult with a limit query", async () => {
    const payload = { success: { total: 1, limit: 1 }, contents: { taunts: ["Arrr!"] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.generateInsult({ limit: 1 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/pirate/generate/insult");
    expect(url.searchParams.get("limit")).toBe("1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("generateLoremIpsum forwards type and limit", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { "lorem-ipsum": "Ahoy" } }));
    const client = createClient({ fetch });
    await client.generateLoremIpsum({ type: "sentences", limit: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pirate/generate/lorem-ipsum");
    expect(url.searchParams.get("type")).toBe("sentences");
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("generateName sends variation and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { names: ["Blackbeard"] } }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.generateName({ variation: "female" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/pirate/generate/name");
    expect(url.searchParams.get("variation")).toBe("female");
    expect(url.searchParams.has("limit")).toBe(false);
  });

  test("translate sends required text and the API secret header", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { translated: "Ahoy matey!" } }));
    const client = new OrchidClient({ fetch, apiSecret: "secret-value" });
    const result = await client.translate({ text: "Hello sir" });
    expect(result).toEqual({ contents: { translated: "Ahoy matey!" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pirate/translate");
    expect(url.searchParams.get("text")).toBe("Hello sir");
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.generateInsult()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.generateName().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.translate({ text: "hi" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.generateLoremIpsum()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.generateInsult({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/pirate/translate")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /pirate/generate/insult",
      "GET /pirate/generate/lorem-ipsum",
      "GET /pirate/generate/name",
      "GET /pirate/translate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generate_pirate_name handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ contents: { names: ["Anne Bonny"] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "generate_pirate_name");
    if (!tool) {
      throw new Error("generate_pirate_name tool missing");
    }
    const result = await tool.handler({ variation: "female", limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ contents: { names: ["Anne Bonny"] } }));
  });

  test("translate_to_pirate validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate_to_pirate", { text: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("translate_to_pirate", { text: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
