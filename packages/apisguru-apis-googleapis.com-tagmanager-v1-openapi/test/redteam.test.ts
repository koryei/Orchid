import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { createTokenRefresher } from "@factory/core";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

function quietFetch(): FetchLike {
  return async () => json({});
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that smuggles credentials or a foreign origin", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://tagmanager.googleapis.com/?next=//evil.example.com" })).toThrow(
      "Base URL must not carry a query or fragment"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/tagmanager/v1/accounts")).toThrow("Unsupported protocol");
  });

  test("buildUrl refuses protocol-relative and backslash-smuggled paths", () => {
    const client = new OrchidClient({ fetch: quietFetch() });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("Unsafe route path");
    expect(() => client.buildUrl("/tagmanager\\..\\evil")).toThrow("Unsafe route path");
    expect(() => client.buildUrl("/tagmanager/v1/../v1/accounts")).toThrow("Unsafe route path");
    expect(client.buildUrl("/tagmanager/v1/accounts").origin).toBe("https://tagmanager.googleapis.com");
  });
});

describe("redteam: path traversal", () => {
  const hostile = ["../../etc/passwd", "a/b", "a%2Fb", "a%2e%2e", "..%5c", ".", "..", "a\r\nb"];

  for (const value of hostile) {
    test(`accountsGet refuses path parameter ${JSON.stringify(value)}`, async () => {
      const { fetch, calls } = mockFetch(() => json({}));
      const client = new OrchidClient({ fetch });
      await expect(client.accountsGet(value)).rejects.toThrow("Unsafe path parameter");
      expect(calls).toHaveLength(0);
    });
  }

  test("a legitimate identifier is still accepted and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountId: "a b" }));
    await createClient({ fetch }).accountsGet("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tagmanager/v1/accounts/a%20b");
  });
});

describe("redteam: prototype pollution", () => {
  test("query keys named __proto__ or constructor are refused", async () => {
    const client = new OrchidClient({ fetch: quietFetch() });
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, string>;
    await expect(client.accountsList(polluted)).rejects.toThrow("Forbidden query parameter");
    await expect(client.accountsList({ constructor: "x" } as unknown as Record<string, string>)).rejects.toThrow(
      "Forbidden query parameter"
    );
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("a body carrying __proto__ or constructor.prototype is refused before serialization", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"name":"x","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.tagsCreate("1", "2", body)).rejects.toThrow("Unsafe request body");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<string, unknown>;
    await expect(client.tagsCreate("1", "2", nested)).rejects.toThrow("Forbidden object key: constructor");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values carrying CRLF are refused", async () => {
    const client = new OrchidClient({
      fetch: quietFetch(),
      accessToken: "token-value",
      headers: { "X-Custom": "ok\r\nX-Injected: evil" },
    });
    await expect(client.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("query values carrying CRLF are refused", async () => {
    const client = new OrchidClient({ fetch: quietFetch() });
    await expect(client.accountsList({ fields: "name\r\nX-Injected: evil" })).rejects.toThrow(
      "Unsafe query parameter value"
    );
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused iteratively without exhausting the stack", async () => {
    const client = new OrchidClient({ fetch: quietFetch() });
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    await expect(client.tagsCreate("1", "2", deep as Record<string, unknown>)).rejects.toThrow(
      "Unsafe request body"
    );
  });

  test("oversized strings and query values are refused", async () => {
    const client = new OrchidClient({ fetch: quietFetch() });
    await expect(client.tagsCreate("1", "2", { big: "x".repeat(1_000_001) })).rejects.toThrow(
      "Input string exceeds the maximum length"
    );
    await expect(client.accountsList({ fields: "x".repeat(5000) })).rejects.toThrow("Query parameter value too long");
  });

  test("MCP schemas reject hostile path and callback values in bounded time", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: quietFetch() }));
    const tool = tools.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ accountId: "../../etc/passwd" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ accountId: "ok", callback: "alert(1);\r\n" }).success).toBe(false);
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ accountId: "a".repeat(4000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages and bodies never contain the access token", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: { message: `bad token ${token}`, token } }, 401));
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.accountsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const rendered = `${error instanceof Error ? error.message : ""} ${JSON.stringify(
      error instanceof ApiError ? error.body : null
    )}`;
    expect(rendered).not.toContain(token);
    expect(rendered).toContain("[REDACTED]");
  });

  test("MCP tool errors are scrubbed of the token", async () => {
    const token = "mcp-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: { message: `leaked ${token}` } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("accounts_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
    expect(MCP_TOOLS).toHaveLength(49);
  });

  test("concurrent refreshes coalesce into a single attempt", async () => {
    let refreshes = 0;
    const refresher = createTokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-token-${refreshes}`;
    });
    const tokens = await Promise.all([refresher.get(), refresher.get(), refresher.get(), refresher.get()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(refresher.refreshCount()).toBe(1);
  });

  test("a failed refresh never exposes the provider error or the token", async () => {
    const refresher = createTokenRefresher(async () => {
      throw new Error("provider said: refresh_token=abc123");
    });
    const error = await refresher.get().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toBe("Token refresh failed");
  });
});
