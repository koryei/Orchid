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

function translation(dialect: string, translated: string, text: string): unknown {
  return { success: { total: 1 }, contents: { translated, text, translation: dialect } };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /translate/cheunh",
      "GET /translate/gungan",
      "GET /translate/huttese",
      "GET /translate/mandalorian",
      "GET /translate/sith",
      "GET /translate/yoda",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("translateYoda sends the required text query parameter", async () => {
    const input = "Master Obiwan has lost a planet.";
    const { fetch, calls } = mockFetch(() => json(translation("yoda", "Lost a planet,  master obiwan has. ", input)));
    const client = new OrchidClient({ fetch });
    const result = await client.translateYoda({ text: input });
    expect(result.contents?.translation).toBe("yoda");
    expect(result.contents?.text).toBe(input);
    expect(result.success?.total).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.funtranslations.com");
    expect(url.pathname).toBe("/translate/yoda");
    expect(url.searchParams.get("text")).toBe(input);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("every dialect method hits its own path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(translation(url.pathname.split("/").pop() ?? "", "translated", "text"))
    );
    const client = createClient({ fetch });
    await client.translateCheunh({ text: "hello" });
    await client.translateGungan({ text: "hello" });
    await client.translateHuttese({ text: "hello" });
    await client.translateMandalorian({ text: "hello" });
    await client.translateSith({ text: "hello" });
    await client.translateYoda({ text: "hello" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/translate/cheunh",
      "/translate/gungan",
      "/translate/huttese",
      "/translate/mandalorian",
      "/translate/sith",
      "/translate/yoda",
    ]);
  });

  test("sends the API secret header only when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(translation("sith", "Nu", "I")));
    const withKey = new OrchidClient({ fetch, apiKey: "secret-value" });
    await withKey.translateSith({ text: "I" });
    expect(calls[0]?.headers.get("X-Funtranslations-Api-Secret")).toBe("secret-value");
    const withoutKey = new OrchidClient({ fetch });
    await withoutKey.translateSith({ text: "I" });
    expect(calls[1]?.headers.get("X-Funtranslations-Api-Secret")).toBeNull();
  });

  test("honours a custom baseUrl with trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json(translation("gungan", "Yousa", "You")));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.translateGungan({ text: "You" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/translate/gungan");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" })
        : json(translation("huttese", "Did u", "Did you"))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.translateHuttese({ text: "Did you" });
    expect(result.contents?.translated).toBe("Did u");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.translateSith({ text: "I" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorized responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.translateCheunh({ text: "hello" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.translateYoda({ text: "hi" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.translateYoda({ text: "hi" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects an empty text parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(translation("yoda", "hi", "hi")));
    const client = new OrchidClient({ fetch });
    await expect(client.translateYoda({ text: "" })).rejects.toThrow("text is required");
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/translate/yoda")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(translation("yoda", "hi", "hi")));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.translateYoda({ text: "hi" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /translate/cheunh",
      "GET /translate/gungan",
      "GET /translate/huttese",
      "GET /translate/mandalorian",
      "GET /translate/sith",
      "GET /translate/yoda",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("translate_yoda handler executes the SDK call", async () => {
    const input = "Master Obiwan has lost a planet.";
    const { fetch } = mockFetch(() => json(translation("yoda", "Lost a planet,  master obiwan has. ", input)));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "translate_yoda");
    if (!tool) {
      throw new Error("translate_yoda tool missing");
    }
    const result = await tool.handler({ text: input });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Lost a planet");
  });

  test("translate_sith handler validates input and forwards text", async () => {
    const { fetch, calls } = mockFetch(() => json(translation("sith", "Nu", "I")));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate_sith", { text: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("translate_sith", { text: "I" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/translate/sith");
    expect(url.searchParams.get("text")).toBe("I");
  });

  test("translate_huttese handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("translate_huttese", { text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("translate_gungan handler reports a missing translation", async () => {
    const { fetch } = mockFetch(() => json({ success: { total: 0 }, contents: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("translate_gungan", { text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("No Gungan translation");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
