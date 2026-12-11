import { describe, expect, test } from "bun:test";
import {
  DocspringClient,
  basicAuthHeader,
  redactSecrets,
  type FetchLike,
  type JsonObject,
  type TokenProvider,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined) => Response = () => json({ status: "success" })
): { fetch: FetchLike; urls: URL[]; headers: Headers[] } {
  const urls: URL[] = [];
  const headers: Headers[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url);
    headers.push(new Headers(init?.headers));
    return handler(url, init);
  };
  return { fetch: fetchImpl, urls, headers };
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (found === undefined) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

describe("SSRF / origin override", () => {
  test("path parameters can never change the request origin", async () => {
    const client = new DocspringClient({ fetch: mockFetch().fetch });
    const attacks = [
      "https://evil.test/steal",
      "//evil.test/steal",
      "http://169.254.169.254/latest/meta-data",
      "https:evil.test",
    ];
    for (const attack of attacks) {
      expect(() =>
        client.buildUrl("/templates/{template_id}", { template_id: attack })
      ).toThrow("Unsafe path parameter");
    }
    const safe = client.buildUrl("/templates/{template_id}", { template_id: "tpl_1" });
    expect(safe.origin).toBe("https://api.docspring.com");
    expect(safe.pathname).toBe("/api/v1/templates/tpl_1");
  });

  test("credentials embedded in baseUrl are refused", () => {
    const client = new DocspringClient({ baseUrl: "https://user:pass@api.docspring.com/api/v1" });
    expect(() => client.buildUrl("/templates")).toThrow("Credentials in baseUrl are not allowed");
    expect(() =>
      new DocspringClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/templates")
    ).toThrow("Unsupported protocol");
  });
});

describe("path traversal", () => {
  test("dot segments, encoded separators and control characters are refused", async () => {
    const client = new DocspringClient({ fetch: mockFetch().fetch });
    const attacks = ["../admin", "%2e%2e", "..%2fadmin", "a%5cb", "a\\b", "a\u0000b", "x".repeat(600)];
    for (const attack of attacks) {
      expect(() =>
        client.buildUrl("/submissions/{submission_id}", { submission_id: attack })
      ).toThrow();
    }
    expect(client.buildUrl("/submissions/{submission_id}", { submission_id: "sub 1" }).pathname).toBe(
      "/api/v1/submissions/sub%201"
    );
  });

  test("the MCP tool surface refuses traversal before any network call", async () => {
    const mock = mockFetch();
    const server = createMcpServer(new DocspringClient({ fetch: mock.fetch }));
    const result = await server.callTool("get_submission", { submission_id: "../etc/passwd" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe path parameter");
    expect(mock.urls).toHaveLength(0);
  });
});

describe("prototype pollution", () => {
  test("polluting keys in JSON bodies are refused and never merged", async () => {
    const client = new DocspringClient({ fetch: mockFetch().fetch });
    const protoPayload = JSON.parse('{"data":{"__proto__":{"polluted":true}}}') as unknown as JsonObject;
    const ctorPayload = JSON.parse(
      '{"data":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as JsonObject;
    await expect(client.generatePDF("tpl_1", protoPayload)).rejects.toThrow("Unsafe object key");
    await expect(client.generatePDF("tpl_1", ctorPayload)).rejects.toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys and MCP inputs are refused", async () => {
    const mock = mockFetch();
    const client = new DocspringClient({ fetch: mock.fetch });
    const query = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as { query?: string };
    expect(() => client.listTemplates(query)).toThrow("Unsafe object key");
    expect(mock.urls).toHaveLength(0);
    const server = createMcpServer(client);
    const result = await server.callTool("generate_pdf", {
      template_id: "tpl_1",
      data: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("CRLF / header injection", () => {
  test("header values, header names and credentials reject CRLF", async () => {
    const badValue = new DocspringClient({
      fetch: mockFetch().fetch,
      headers: { "X-Test": "ok\r\nSet-Cookie: evil=1" },
      maxRetries: 0,
    });
    await expect(badValue.listFolders()).rejects.toThrow("Invalid CRLF sequence in header value");
    const badName = new DocspringClient({
      fetch: mockFetch().fetch,
      headers: { "Bad Name": "x" },
      maxRetries: 0,
    });
    await expect(badName.listFolders()).rejects.toThrow("Invalid header name");
    expect(() => basicAuthHeader("id\r\nX-Evil: 1", "secret")).toThrow(
      "Invalid CRLF sequence in credentials"
    );
  });

  test("a token provider returning CRLF or an empty token is rejected", async () => {
    const provider: TokenProvider = { getToken: async () => "abc\r\nX-Evil: 1" };
    const client = new DocspringClient({ fetch: mockFetch().fetch, authProvider: provider });
    await expect(client.testAuthentication()).rejects.toThrow("invalid token");
    const empty: TokenProvider = { getToken: async () => "" };
    await expect(
      new DocspringClient({ fetch: mockFetch().fetch, authProvider: empty }).testAuthentication()
    ).rejects.toThrow("invalid token");
  });
});

describe("ReDoS / oversized payload / deep nesting", () => {
  test("deeply nested bodies are refused before serialisation", async () => {
    const client = new DocspringClient({ fetch: mockFetch().fetch });
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let index = 0; index < 40; index += 1) {
      const next: Record<string, unknown> = {};
      cursor["n"] = next;
      cursor = next;
    }
    await expect(client.batchGeneratePdfs(root as unknown as JsonObject)).rejects.toThrow(
      "Payload nesting too deep"
    );
  });

  test("oversized payloads are refused and adversarial strings parse in linear time", async () => {
    const client = new DocspringClient({ fetch: mockFetch().fetch });
    await expect(client.batchGeneratePdfs({ blob: "a".repeat(1_100_000) })).rejects.toThrow(
      "Payload too large"
    );
    const started = Date.now();
    const adversarial = `${"a".repeat(200_000)}!${"(x+x)+".repeat(20_000)}`;
    const parsed = tool("list_templates").inputSchema.safeParse({ query: adversarial });
    expect(parsed.success).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("auth token leakage and OAuth refresh race", () => {
  test("tokens are redacted from error messages", async () => {
    const secret = "tok_live_9f8e7d6c5b4a";
    const throwing: FetchLike = async () => {
      throw new Error(`upstream rejected Authorization: Bearer ${secret}`);
    };
    const client = new DocspringClient({ fetch: throwing, maxRetries: 0 });
    const error = await client.testAuthentication().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }
    expect(redactSecrets(`password=${secret}`)).not.toContain(secret);
    const failing = new DocspringClient({
      fetch: mockFetch(() => json({ status: "error" }, 401)).fetch,
      apiTokenId: "id",
      apiTokenSecret: secret,
      maxRetries: 0,
    });
    const httpError = await failing.testAuthentication().catch((caught: unknown) => caught);
    if (httpError instanceof Error) {
      expect(httpError.message).not.toContain(secret);
    }
  });

  test("concurrent requests collapse into one token refresh", async () => {
    let refreshes = 0;
    const provider: TokenProvider = {
      getToken: () => {
        refreshes += 1;
        return new Promise<string>((resolve) => {
          setTimeout(() => resolve("tok_single_flight"), 5);
        });
      },
    };
    const mock = mockFetch();
    const client = new DocspringClient({ fetch: mock.fetch, authProvider: provider });
    await Promise.all([
      client.testAuthentication(),
      client.testAuthentication(),
      client.testAuthentication(),
      client.testAuthentication(),
    ]);
    expect(refreshes).toBe(1);
    expect(mock.headers.every((header) => header.get("Authorization") === "Bearer tok_single_flight")).toBe(
      true
    );
    expect(mock.headers[0]?.get("Authorization")).not.toContain("Basic");
  });
});
