import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CompanyMatchClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const sampleKey = { Simkey: "ACME-INC-8F31", Code: "Success", Credits: "999" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /getcompanymatch",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getcompanymatch");
  });
});

describe("CompanyMatchClient", () => {
  test("getCompanyMatch calls the endpoint with license and company query params", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = new CompanyMatchClient({ fetch });
    const result = await client.getCompanyMatch({ license: "key_123", company: "Acme Inc" });
    expect(result.Simkey).toBe("ACME-INC-8F31");
    expect(result.Credits).toBe("999");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getcompanymatch");
    expect(url.searchParams.get("license")).toBe("key_123");
    expect(url.searchParams.get("company")).toBe("Acme Inc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("trims the company name and encodes special characters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = createClient({ fetch });
    await client.getCompanyMatch({ license: "abc", company: "  Foo & Bar, Ltd.  " });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("company")).toBe("Foo & Bar, Ltd.");
  });

  test("rejects empty or oversized inputs before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = new CompanyMatchClient({ fetch });
    await expect(client.getCompanyMatch({ license: "abc", company: "   " })).rejects.toThrow(
      "must not be empty"
    );
    await expect(client.getCompanyMatch({ license: "", company: "Acme" })).rejects.toThrow(
      "Empty query parameter: license"
    );
    await expect(
      client.getCompanyMatch({ license: "abc", company: "x".repeat(513) })
    ).rejects.toThrow("at most 512 characters");
    expect(calls).toHaveLength(0);
  });

  test("normalizes the base URL and blocks unsupported protocols", () => {
    const client = new CompanyMatchClient({ baseUrl: "https://example.test/" });
    expect(client.buildUrl("/getcompanymatch").toString()).toBe(
      "https://example.test/getcompanymatch"
    );
    expect(client.buildUrl("/getcompanymatch", { company: "Acme", skip: "" }).toString()).toBe(
      "https://example.test/getcompanymatch?company=Acme"
    );
    expect(() => new CompanyMatchClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Code: "SlowDown" }, 429, { "Retry-After": "0" }) : json(sampleKey)
    );
    const client = new CompanyMatchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCompanyMatch({ license: "k", company: "Acme" })).resolves.toEqual(
      sampleKey
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "Down" }, 503));
    const client = new CompanyMatchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCompanyMatch({ license: "k", company: "Acme" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: "Down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 invalid licence responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "InvalidLicense" }, 403));
    const client = new CompanyMatchClient({ fetch, maxRetries: 3 });
    await expect(client.getCompanyMatch({ license: "bad", company: "Acme" })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CompanyMatchClient({ fetch, maxRetries: 0 });
    await expect(client.getCompanyMatch({ license: "k", company: "Acme" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers and honours the caller abort signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new CompanyMatchClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.getCompanyMatch({ license: "k", company: "Acme" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new CompanyMatchClient({
      fetch: mockFetch(() => json(sampleKey)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getCompanyMatch({ license: "k", company: "Acme" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ license: "k" }).success).toBe(false);
    }
  });

  test("get_company_match handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const tools = createMcpTools(new CompanyMatchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_company_match");
    if (!tool) {
      throw new Error("get_company_match tool missing");
    }
    const result = await tool.handler({ license: "key_123", company: "Acme Inc" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleKey);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("company")).toBe("Acme Inc");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "InvalidLicense" }, 403));
    const server = createMcpServer(new CompanyMatchClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_company_match", { license: "k" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_company_match", {
      license: "bad",
      company: "Acme Inc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new CompanyMatchClient({ fetch: mockFetch(() => json(sampleKey)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-interzoid.com-getcompanymatch-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
