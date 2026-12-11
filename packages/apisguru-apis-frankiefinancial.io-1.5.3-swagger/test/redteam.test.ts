import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

function requireTool(tools: ReturnType<typeof createMcpTools>, name: string) {
  const tool = tools.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool ${name} missing`);
  }
  return tool;
}

describe("redteam: SSRF and origin override", () => {
  test("blocks protocol-relative paths, credential URLs and foreign origins", () => {
    const client = new OrchidClient({ baseUrl: "https://api.demo.frankiefinancial.io/compliance/v1.2" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative");
    expect(client.buildUrl("/@evil.test/steal").origin).toBe("https://api.demo.frankiefinancial.io");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" }).buildUrl("/ruok")).toThrow(
      "credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/ruok")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded separators and control characters in path params", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    for (const hostile of ["..", "../admin", "%2e%2e%2fadmin", "a%2Fb", "a\\b", "a/b", ".", "ok\u0000", "%2e%2e"]) {
      await expect(client.queryEntity(hostile)).rejects.toThrow("Unsafe path parameter");
    }
    await expect(client.queryDocument("%2E%2E/secret")).rejects.toThrow("Unsafe path parameter");
  });

  test("MCP path params reject traversal before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const result = await requireTool(tools, "query_entity").handler({ entityId: "../../etc/passwd" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__/constructor keys in JSON bodies without polluting Object.prototype", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.createEntity(protoBody)).rejects.toThrow("Unsafe JSON key");
    const ctorBody = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    await expect(client.createEntity(ctorBody)).rejects.toThrow("Unsafe JSON key");
    const polluted = ({} as Record<string, unknown>).polluted;
    expect(polluted).toBeUndefined();
  });

  test("rejects prototype keys in query maps", () => {
    const client = new OrchidClient();
    const hostile = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/ruok", hostile)).toThrow("Unsafe query parameter name");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF injected auth and custom header values", async () => {
    const injectedKey = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
      apiKey: "abc\r\nX-Evil: 1",
    });
    await expect(injectedKey.statusCheck()).rejects.toThrow("Invalid character in header value");

    const injectedHeader = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(injectedHeader.statusCheck()).rejects.toThrow("Invalid character in header value");

    const badName = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
      headers: { "X-Bad\r\nInjected": "1" },
    });
    await expect(badName.statusCheck()).rejects.toThrow("Invalid header name");

    const customerInjection = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(customerInjection.statusCheck({}, { customerId: "c1\nSet-Cookie: x" })).rejects.toThrow(
      "Invalid character in header value"
    );
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("rejects deeply nested bodies via the Zod MCP schema", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = requireTool(tools, "create_entity");
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    const result = tool.inputSchema.safeParse({ body: nested });
    expect(result.success).toBe(false);
  });

  test("rejects oversized payloads and pathological strings in linear time", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(client.createEntity({ blob: "a".repeat(1_100_000) })).rejects.toThrow("Payload too large");
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const checkOrganisation = requireTool(tools, "check_organisation");
    const started = Date.now();
    const result = checkOrganisation.inputSchema.safeParse({
      entityId: "e1",
      checkType: `${"a1_".repeat(100)}!`,
    });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts secrets from MCP error results", async () => {
    const failing: FetchLike = () =>
      Promise.reject(new Error("unauthorized api_key=sk_live_deadbeef Bearer abc.def.ghi"));
    const tools = createMcpTools(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await requireTool(tools, "query_entity").handler({ entityId: "e1" });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("sk_live_deadbeef");
    expect(text).not.toContain("abc.def.ghi");
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent requests share exactly one OAuth refresh and never leak the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ puppy: true }));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      apiKeyProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "token-1";
      },
    });
    const results = await Promise.all([client.statusCheck(), client.statusCheck(), client.statusCheck()]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("api_key")).toBe("token-1");
      expect(call.url).not.toContain("token-1");
    }
  });

  test("does not expose the API key in thrown ApiError messages", async () => {
    const { fetch } = mockFetch(() => json({ errorMsg: "denied" }, 401));
    const client = new OrchidClient({ fetch, apiKey: "super-secret-key", maxRetries: 0 });
    const error = await client.statusCheck().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("super-secret-key");
      expect(error.message).toBe("HTTP 401 for GET /ruok");
    }
  });
});

describe("redteam: MCP server surface", () => {
  test("unknown tool names are not echoed back and strict schemas reject extra keys", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("<script>alert(1)</script>", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text ?? "").not.toContain("<script>");
    const strict = requireTool(
      createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch })),
      "status_check"
    );
    expect(strict.inputSchema.safeParse({ askingNicely: true, extra: 1 }).success).toBe(false);
  });
});
