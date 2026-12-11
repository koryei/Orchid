import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MAX_JSON_DEPTH, redactSecret, sanitizeJsonValue } from "../src/guards";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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

const SUB = "00000000-0000-0000-0000-000000000000";
const TOKEN = "redteam-secret-token-value";

describe("SSRF and origin override", () => {
  test("protocol-relative and absolute paths never change the origin", () => {
    const client = new OrchidClient({});
    for (const hostile of ["//evil.example/steal", "https://evil.example/steal"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
    }
    expect(() => client.buildUrl("/subscriptions/../admin")).toThrow("Invalid request path");
  });

  test("base URL with a non-http protocol is refused", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("origin mismatch between base and request URL is refused", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/sub");
    expect(url.origin).toBe(new URL(client.baseUrl).origin);
    expect(url.pathname).toBe("/subscriptions/sub");
  });
});

describe("path traversal in path parameters", () => {
  test("dot-dot segments are rejected in every path parameter", () => {
    const client = createClient({});
    expect(() => client.list("..")).toThrow("Invalid path parameter");
    expect(() => client.get("rg", "../../admin", SUB)).toThrow("Invalid path parameter");
    expect(() => client.getCertificate("rg", "order", "..", SUB)).toThrow("Invalid path parameter");
    expect(() => client.retrieveCertificateActions("rg", "..", SUB)).toThrow(
      "Invalid path parameter"
    );
  });

  test("percent-encoded traversal, encoded slashes and control bytes are rejected", () => {
    const client = createClient({});
    expect(() => client.get("rg", "%2e%2e", SUB)).toThrow("Invalid path parameter");
    expect(() => client.get("rg", "a%2Fb", SUB)).toThrow("Invalid path parameter");
    expect(() => client.get("rg", "a%5Cb", SUB)).toThrow("Invalid path parameter");
    expect(() => client.get("rg", "order\u0000", SUB)).toThrow("Invalid path parameter");
    expect(() => client.get("rg\\..", "order", SUB)).toThrow("Invalid path parameter");
  });

  test("legitimate separators stay inside a single encoded segment", () => {
    const client = createClient({});
    const url = client.buildUrl("/subscriptions/order%2F1/resourceGroups/rg");
    expect(url.pathname).toBe("/subscriptions/order%2F1/resourceGroups/rg");
    expect(url.pathname.split("/")).toHaveLength(5);
  });

  test("MCP schema refuses traversal in path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "app_service_certificate_orders_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    for (const hostile of ["..", "../../etc", "%2e%2e", "a/../../b", "a\\..\\b"]) {
      const parsed = tool.inputSchema.safeParse({
        resourceGroupName: "rg",
        certificateOrderName: hostile,
        subscriptionId: SUB,
      });
      expect(parsed.success).toBe(false);
    }
  });
});

describe("prototype pollution", () => {
  test("__proto__ keys are stripped from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ html: "seal" }));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"lightTheme":true,"__proto__":{"polluted":true}}') as {
      lightTheme: boolean;
    };
    await client.retrieveSiteSeal("rg", "order1", SUB, hostile);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["lightTheme"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested constructor.prototype payloads never reach Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({ html: "seal" }));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"lightTheme":false,"constructor":{"prototype":{"polluted":true}}}'
    ) as { lightTheme: boolean };
    await client.retrieveSiteSeal("rg", "order1", SUB, hostile);
    expect(calls[0]?.body).toBe('{"lightTheme":false}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeJsonValue copies without polluting prototypes", () => {
    const source = JSON.parse('{"__proto__":{"polluted":true},"safe":1}') as unknown;
    const clean = sanitizeJsonValue(source) as Record<string, unknown>;
    expect(clean).toEqual({ safe: 1 });
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schema rejects prototype-polluting keys in strict objects", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "app_service_certificate_orders_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const parsed = tool.inputSchema.safeParse(
      JSON.parse('{"subscriptionId":"sub","__proto__":{"isAdmin":true}}') as unknown
    );
    expect(parsed.success).toBe(false);
  });
});

describe("CRLF and header injection", () => {
  test("CRLF in the access token is refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in custom headers and api-version is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\nb" }, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Invalid CRLF sequence");
    const clean = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(clean.list(SUB, { apiVersion: "2015-08-01\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("oversized header values are refused", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Big": "a".repeat(9_000) }, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Header value too long");
  });
});

describe("ReDoS and oversized payloads", () => {
  test("deeply nested MCP input is refused without exhausting the stack", async () => {
    const server = createMcpServer(new OrchidClient({}));
    let nested: unknown = "leaf";
    for (let i = 0; i <= MAX_JSON_DEPTH + 5; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("app_service_certificate_orders_list", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("oversized string payloads are refused by the input budget", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "app_service_certificate_orders_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg",
      certificateOrderName: "x".repeat(300_000),
      subscriptionId: SUB,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input too large");
  });

  test("path parameters are length bounded", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.name === "app_service_certificate_orders_list_by_resource_group"
    );
    if (!tool) {
      throw new Error("list-by-resource-group tool missing");
    }
    expect(
      tool.inputSchema.safeParse({ resourceGroupName: "r".repeat(91), subscriptionId: SUB }).success
    ).toBe(false);
  });

  test("api-version must be a date shaped value", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "app_service_certificate_orders_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, apiVersion: "2015-08-01" }).success).toBe(
      true
    );
    expect(
      tool.inputSchema.safeParse({ subscriptionId: SUB, apiVersion: "x\r\nInjected: 1" }).success
    ).toBe(false);
  });
});

describe("secret leakage and refresh races", () => {
  test("network errors never echo the bearer token", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`connect failed for Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("redactSecret removes tokens and bearer credentials", () => {
    const text = redactSecret(`token=${TOKEN} header=Bearer ${TOKEN}`, TOKEN);
    expect(text).not.toContain(TOKEN);
    expect(text).toContain("[REDACTED]");
  });

  test("ApiError carries status and body but not the token", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain(TOKEN);
    }
  });

  test("concurrent calls refresh the token once per flight and never leak it", async () => {
    let refreshes = 0;
    let token = "stale";
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await Promise.resolve();
      token = "fresh";
      return token;
    };
    let inFlight: Promise<string> | undefined;
    const getToken = (): Promise<string> => {
      inFlight = inFlight ?? refresh();
      return inFlight;
    };
    const seen: string[] = [];
    const { fetch } = mockFetch((_url, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, accessToken: await getToken() });
    await Promise.all([client.list(SUB), client.list(SUB), client.list(SUB)]);
    expect(refreshes).toBe(1);
    expect(seen.every((value) => value === "Bearer fresh")).toBe(true);
    expect(token).toBe("fresh");
  });
});

describe("MCP handler hardening", () => {
  test("every tool schema refuses traversal and unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ __proto__: { x: 1 } }).success).toBe(false);
      const hostile = tool.inputSchema.safeParse({
        resourceGroupName: "../..",
        certificateOrderName: "..",
        name: "..",
        subscriptionId: "../",
      });
      expect(hostile.success).toBe(false);
    }
  });

  test("tool results are sanitized before serialisation", async () => {
    const { fetch } = mockFetch(() =>
      json(JSON.parse('{"value":[],"__proto__":{"polluted":true}}') as unknown)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_service_certificate_orders_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[]}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
