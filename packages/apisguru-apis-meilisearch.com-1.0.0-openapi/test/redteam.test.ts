import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  UnsafeInputError,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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

function tool(name: string, fetchImpl: FetchLike) {
  const found = createMcpTools(new OrchidClient({ fetch: fetchImpl })).find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`tool ${name} missing`);
  }
  return found;
}

describe("red-team: SSRF and origin override", () => {
  test("protocol-relative and absolute paths cannot retarget the request host", () => {
    const client = new OrchidClient({ baseUrl: "https://api.example.test" });
    for (const hostile of ["//169.254.169.254/latest/meta-data", "https://evil.example/steal", "/http://evil.example"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://api.example.test");
      expect(url.host).toBe("api.example.test");
    }
    expect(client.buildUrl("/health").toString()).toBe("https://api.example.test/health");
  });

  test("backslash smuggling and non-http base URLs are rejected", () => {
    const client = new OrchidClient({ baseUrl: "https://api.example.test" });
    expect(() => client.buildUrl("/\\evil.example/steal")).toThrow(UnsafeInputError);
    expect(() => client.buildUrl("\\\\evil.example")).toThrow(UnsafeInputError);
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/health")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "gopher://localhost" }).buildUrl("/health")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "not a url" }).buildUrl("/health")).toThrow("Invalid base URL");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are rejected", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "/indexes/../keys",
      "/indexes/%2e%2e/keys",
      "/indexes/%2E%2E/keys",
      "/indexes/%252e%252e/keys",
      "/indexes/..%2fkeys",
      "/indexes/%2e%2e%2fkeys",
      "/indexes/./keys",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(UnsafeInputError);
    }
    expect(client.buildUrl("/indexes/books/search").pathname).toBe("/indexes/books/search");
  });

  test("malformed percent-encoding is rejected instead of passed through", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/indexes/%zz")).toThrow("Malformed percent-encoding");
    expect(() => client.buildUrl("/indexes/%e0%a4")).toThrow("Malformed percent-encoding");
  });
});

describe("red-team: prototype pollution", () => {
  test("query bags with __proto__ or constructor keys are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"limit":1}') as Record<string, unknown>;
    await expect(client.getIndexes(polluted)).rejects.toThrow("Prototype pollution blocked");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("JSON bodies carrying prototype keys are rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ taskUid: 1 }));
    const client = new OrchidClient({ fetch });
    const payload = JSON.parse('{"id":1,"constructor":{"prototype":{"admin":true}}}') as Record<string, unknown>;
    await expect(client.addOrReplaceDocuments(payload as never)).rejects.toThrow("Prototype pollution");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("MCP schemas reject prototype keys in synonym maps", async () => {
    const synonymTool = tool("update_synonyms", mockFetch(() => json({})).fetch);
    const result = await synonymTool.handler(JSON.parse('{"body":{"__proto__":["x"]}}'));
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in custom headers and bearer tokens is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } }).health()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(new OrchidClient({ fetch, apiKey: "key\r\nX-Injected: 1" }).health()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(new OrchidClient({ fetch, headers: { "X-Bad Name": "value" } }).health()).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });

  test("header values with NUL bytes are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch, headers: { "X-Test": "a\u0000b" } }).health()).rejects.toThrow(
      UnsafeInputError
    );
  });
});

describe("red-team: denial of service", () => {
  test("deeply nested payloads are rejected by the client", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.updateSettings(deep as never)).rejects.toThrow("maximum depth");
    expect(calls).toHaveLength(0);
  });

  test("deeply nested payloads are rejected by the Zod MCP schemas", async () => {
    const settingsTool = tool("update_settings", mockFetch(() => json({})).fetch);
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const result = await settingsTool.handler({ body: deep });
    expect(result.isError).toBe(true);
  });

  test("oversized strings and arrays are rejected by the Zod MCP schemas", async () => {
    const { fetch } = mockFetch(() => json({}));
    const searchTool = tool("search_in_index", fetch);
    expect((await searchTool.handler({ q: "a".repeat(100_000) })).isError).toBe(true);
    const batchTool = tool("delete_documents", fetch);
    expect((await batchTool.handler({ body: Array.from({ length: 20_000 }, (_v, i) => i) })).isError).toBe(true);
    expect((await searchTool.handler({ q: "safe query" })).isError).toBeUndefined();
  });

  test("input matching completes quickly for adversarial strings", async () => {
    const searchTool = tool("search_in_index", mockFetch(() => json({ hits: [] })).fetch);
    const started = Date.now();
    await searchTool.handler({ filter: "a=".repeat(2_000) });
    await searchTool.handler({ q: `${"a".repeat(4_000)}!` });
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("red-team: credential leakage and refresh races", () => {
  test("error bodies redact bearer credentials", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "invalid Authorization: Bearer super-secret-token", code: "invalid_api_key" }, 401)
    );
    const error = await new OrchidClient({ fetch, apiKey: "super-secret-token" })
      .getAllSettings()
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain("super-secret-token");
      expect(JSON.stringify(error.body)).toContain("[redacted]");
    }
  });

  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ status: "available" }));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `rotated-${refreshes}`;
      },
    });
    await Promise.all([client.health(), client.version(), client.globalStats(), client.health()]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer rotated-1");
    }
  });

  test("a rejected refresh propagates and does not stick", async () => {
    const { fetch } = mockFetch(() => json({ status: "available" }));
    let attempt = 0;
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    await expect(client.health()).rejects.toThrow("refresh failed");
    await expect(client.health()).resolves.toEqual({ status: "available" });
    expect(attempt).toBe(2);
  });
});

describe("red-team: manifest integrity", () => {
  test("every MCP tool still exposes a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});
