import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { startChaosServer, type ChaosServer } from "./chaos-harness";

let server: ChaosServer;

beforeAll(() => {
  server = startChaosServer();
});

afterAll(() => {
  server.stop();
});

function client(options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2, ...options });
}

function reset(steps: Parameters<ChaosServer["script"]>[0] = []): void {
  server.requests.length = 0;
  server.script(steps);
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    reset([
      { status: 429, body: '{"message":"slow down"}', headers: { "Retry-After": "1" } },
      { status: 200, body: '[{"name":"color"}]' },
    ]);
    const started = Date.now();
    const filters = await client().getFilters();
    expect(filters).toHaveLength(1);
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    reset([{ status: 429 }, { status: 429 }, { status: 200, body: "[]" }]);
    const domains = await client().getDomains();
    expect(domains).toEqual([]);
    expect(server.requests).toHaveLength(3);
  });

  test("429 exhausts retries into an ApiError carrying the status", async () => {
    reset([{ status: 429 }, { status: 429 }, { status: 429 }, { status: 429 }]);
    const error = await client().getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.requests).toHaveLength(3);
  });

  test("Retry-After is clamped instead of sleeping for hours", async () => {
    reset([{ status: 429, headers: { "Retry-After": "3600" } }, { status: 200, body: "[]" }]);
    const started = Date.now();
    await client().getFilters();
    expect(Date.now() - started).toBeLessThan(3_500);
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 then 503 then success", async () => {
    reset([{ status: 502 }, { status: 503 }, { status: 200, body: '[{"key":"N12"}]' }]);
    const brands = await client({ maxRetries: 3 }).searchBrands();
    expect(brands).toHaveLength(1);
    expect(server.requests).toHaveLength(3);
  });

  test("504 gateway timeout is retried", async () => {
    reset([{ status: 504, body: '{"message":"timeout"}' }, { status: 200, body: "[]" }]);
    await client().getFacets({ brand: ["N12"] });
    expect(server.requests).toHaveLength(2);
  });

  test("every attempt failing surfaces the last error body", async () => {
    reset([
      { status: 503, body: '{"status":503,"message":"down"}' },
      { status: 503, body: '{"status":503,"message":"down"}' },
    ]);
    const error = await client({ maxRetries: 1 }).getDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, message: "down" });
    }
  });

  test("a network failure is retried and can recover", async () => {
    let attempt = 0;
    const flaky = async (): Promise<Response> => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("ECONNRESET");
      }
      return new Response("[]", { status: 200 });
    };
    const domains = await client({ fetch: flaky }).getDomains();
    expect(domains).toEqual([]);
    expect(attempt).toBe(2);
  });

  test("a persistent network failure becomes a status 0 ApiError", async () => {
    const down = async (): Promise<Response> => {
      throw new Error("ECONNREFUSED");
    };
    const error = await client({ fetch: down, maxRetries: 1 }).getDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toBe("ECONNREFUSED");
    }
  });

  test("401 invalidates the cached token so the next call refreshes", async () => {
    let refreshes = 0;
    reset([{ status: 401, body: '{"message":"expired"}' }, { status: 200, body: "[]" }]);
    const api = client({
      getAccessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}-abcdefgh`;
      },
    });
    await api.getFilters().catch(() => undefined);
    expect(refreshes).toBe(1);
    await api.getFilters();
    expect(refreshes).toBe(2);
    expect(server.requests[1]?.authorization).toBe("Bearer token-2-abcdefgh");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hung request is aborted by the per-attempt timeout", async () => {
    reset([{ hang: true }]);
    const error = await client({ timeoutMs: 25, maxRetries: 0 }).getDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
    }
  });

  test("a hung request is retried before giving up", async () => {
    reset([{ hang: true }, { hang: true }, { status: 200, body: "[]" }]);
    const domains = await client({ timeoutMs: 25, maxRetries: 2 }).getDomains();
    expect(domains).toEqual([]);
    expect(server.requests).toHaveLength(3);
  });

  test("a caller signal aborts an in-flight request", async () => {
    reset([{ hang: true }]);
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 0 }).getFilters({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("a pre-aborted signal causes at most one network attempt", async () => {
    reset([{ status: 200, body: "[]" }]);
    const controller = new AbortController();
    controller.abort();
    await client().getFilters({}, { signal: controller.signal }).catch(() => undefined);
    expect(server.requests.length).toBeLessThanOrEqual(1);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    reset([{ status: 200, body: '{"content": [}' }]);
    await expect(client({ maxRetries: 0 }).getFilters()).rejects.toThrow("Malformed JSON response");
  });

  test("truncated JSON on an article response is rejected", async () => {
    reset([{ status: 200, body: '{"id":"BE824G002-C11","units":[' }]);
    await expect(client({ maxRetries: 0 }).getArticle("BE824G002-C11")).rejects.toThrow("Malformed JSON response");
  });

  test("malformed error bodies are capped and kept as text", async () => {
    reset([{ status: 500, body: "x".repeat(5_000) }]);
    const error = await client({ maxRetries: 0 }).getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(typeof error.body).toBe("string");
      expect(String(error.body).length).toBeLessThanOrEqual(512);
    }
  });

  test("empty 204 responses resolve to undefined", async () => {
    reset([{ status: 204 }]);
    const units = await client().getArticleUnits("BE824G002-C11");
    expect(units).toBeUndefined();
  });

  test("empty 200 bodies resolve to undefined", async () => {
    reset([{ status: 200, body: "" }]);
    const media = await client().getArticleMedia("BE824G002-C11");
    expect(media).toBeUndefined();
  });

  test("prototype pollution keys are stripped from chaos payloads", async () => {
    reset([{ status: 200, body: '{"id":"X","__proto__":{"polluted":"yes"}}' }]);
    const article = (await client().getArticle("X")) as unknown as Record<string, unknown>;
    expect(article.id).toBe("X");
    expect(Object.prototype.hasOwnProperty.call(article, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("chaos: MCP server under failure", () => {
  test("MCP tool errors carry the HTTP status prefix", async () => {
    reset([{ status: 500, body: '{"message":"boom"}' }]);
    const tools = createMcpTools(client({ maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_domains");
    if (!tool) {
      throw new Error("get_domains tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("MCP retries a 429 and returns the recovered payload", async () => {
    reset([{ status: 429, headers: { "Retry-After": "1" } }, { status: 200, body: '[{"key":"women"}]' }]);
    const api = createMcpServer(client());
    const result = await api.callTool("search_categories", { name: ["women"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"key":"women"}]');
    expect(server.requests).toHaveLength(2);
  });

  test("MCP rejects oversized and deeply nested input without hanging", async () => {
    reset([]);
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "search_articles");
    if (!tool) {
      throw new Error("search_articles tool missing");
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ fullText: "a".repeat(100_000) }).success).toBe(false);
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 200; i += 1) {
      deep = { brand: deep };
    }
    expect(tool.inputSchema.safeParse(deep).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});
