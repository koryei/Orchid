import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DkimKeys,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, summarizeDkimKeys } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const CREATED: DkimKeys = {
  dkimKeys: [
    "'n3zbltwizctxpgcmqrars4bmfdd3zlyo._domainkey.valdie.co','CNAME','n3zbltwizctxpgcmqrars4bmfdd3zlyo.dkim.amazonses.com'",
  ],
  status: "created",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /api/mail-service/pvt/providers/{EmailProvider}/dkim",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createDKIM posts to the templated path and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const client = new OrchidClient({ fetch, appKey: "key-1", appToken: "token-1" });
    const result = await client.createDKIM({ emailProvider: "help@valdie.co" });
    expect(result).toEqual(CREATED);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) {
      throw new Error("expected one request");
    }
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      "https://vtex.local/api/mail-service/pvt/providers/help%40valdie.co/dkim"
    );
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(call.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(call.body).toBeNull();
  });

  test("createDKIM honours a custom baseUrl and merges extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ dkimKeys: null, status: "emailNotFound" }));
    const client = createClient({
      fetch,
      baseUrl: "https://acme.vtexcommercestable.com.br/",
      headers: { "X-Trace": "abc" },
    });
    const result = await client.createDKIM({ emailProvider: "sender@acme.test" });
    expect(result.status).toBe("emailNotFound");
    const call = calls[0];
    if (!call) {
      throw new Error("expected one request");
    }
    const url = new URL(call.url);
    expect(url.origin).toBe("https://acme.vtexcommercestable.com.br");
    expect(url.pathname).toBe(
      "/api/mail-service/pvt/providers/sender%40acme.test/dkim"
    );
    expect(call.headers.get("X-Trace")).toBe("abc");
  });

  test("createDKIM rejects an empty e-mail provider before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const client = new OrchidClient({ fetch });
    await expect(client.createDKIM({ emailProvider: "" })).rejects.toThrow(
      "emailProvider is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CREATED)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createDKIM({ emailProvider: "help@valdie.co" })).resolves.toEqual(CREATED);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const body = { code: 503, message: "down" };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .createDKIM({ emailProvider: "help@valdie.co" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorized responses", async () => {
    const body = {
      status: 401,
      title: "Unauthorized",
      traceId: "00-f8949e0e2a80ff4481b4375908349701-a6a7ecf8b50a2043-00",
      type: "https://tools.ietf.org/html/rfc7235#section-3.1",
    };
    const { fetch, calls } = mockFetch(() => json(body, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createDKIM({ emailProvider: "help@valdie.co" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createDKIM({ emailProvider: "help@valdie.co" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.createDKIM({ emailProvider: "help@valdie.co" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/api/mail-service/pvt/providers/a%40b.co/dkim")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CREATED));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.createDKIM({ emailProvider: "help@valdie.co" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /api/mail-service/pvt/providers/{EmailProvider}/dkim",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ emailProvider: "not-an-email" }).success).toBe(false);
    }
  });

  test("create_dkim_keys handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_dkim_keys");
    if (!tool) {
      throw new Error("create_dkim_keys tool missing");
    }
    const result = await tool.handler({ emailProvider: "help@valdie.co" });
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "";
    const parsed = JSON.parse(text) as { status: string; recordCount: number };
    expect(parsed.status).toBe("created");
    expect(parsed.recordCount).toBe(1);
    expect(calls).toHaveLength(1);
  });

  test("create_dkim_keys validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_dkim_keys", { emailProvider: 5 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("create_dkim_keys reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_dkim_keys", { emailProvider: "help@valdie.co" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CREATED)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("message-center");
  });

  test("summarizeDkimKeys handles a null key list", () => {
    expect(summarizeDkimKeys({ dkimKeys: null, status: "emailNotVerified" })).toBe(
      JSON.stringify({ status: "emailNotVerified", recordCount: 0, dkimKeys: [] })
    );
  });
});
