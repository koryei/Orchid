import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  decodeRepeatedly,
  hasUnsafeKey,
  jsonDepth,
  pathParam,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools, safeString } from "../src/mcp";

type Recorded = { url: string; method: string; headers: Headers; body: string | null };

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

const SUBSCRIPTION = "sub-1234";
const TOKEN = "secret-token-value-abc";
const baseOptions = { subscriptionId: SUBSCRIPTION, token: TOKEN, maxRetries: 0 } as const;

describe("red-team: SSRF and origin override", () => {
  test("rejects credential URLs and non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Credentials in base URL are not allowed"
    );
  });

  test("keeps the request origin pinned when a query value carries an absolute URL", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    const url = client.buildUrl("/x", { next: "https://attacker.test/steal" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("next")).toBe("https://attacker.test/steal");
  });

  test("blocks authority override through path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() => client.resolvePath("/x/{location}", { location: "@attacker.test" })).toThrow("Invalid path parameter");
    expect(() => client.resolvePath("/x/{location}", { location: "//attacker.test" })).toThrow("Invalid path parameter");
    expect(() => client.resolvePath("/x/{location}", { location: "a:b" })).toThrow("Invalid path parameter");
  });
});

describe("red-team: path traversal", () => {
  test("blocks raw, encoded and double-encoded traversal segments", () => {
    const payloads = ["..", "../", "..%2f..", "%2e%2e", "%2e%2e%2f", "%252e%252e%252f", "a/../../b", "..\\..", "a%00b"];
    for (const payload of payloads) {
      expect(() => pathParam("resourceGroupName", payload)).toThrow();
    }
    expect(pathParam("resourceGroupName", "rg-safe_1.2")).toBe("rg-safe_1.2");
    expect(decodeRepeatedly("%252e%252e")).toBe("..");
  });

  test("rejects traversal, oversized segments and control characters via resolvePath", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() => client.resolvePath("/x/{vmName}", { vmName: "%2e%2e%2fsecrets" })).toThrow("Invalid path parameter");
    expect(() => client.resolvePath("/x/{vmName}", { vmName: "a".repeat(300) })).toThrow("exceeds");
    expect(() => client.resolvePath("/x/{vmName}", { vmName: "line\nbreak" })).toThrow("Invalid path parameter");
    expect(client.resolvePath("/x/{vmName}", { vmName: "vm 1" })).toBe("/x/vm%201");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects polluting keys in bodies, query and path params", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(hasUnsafeKey(protoPayload)).toBe(true);
    expect(() => sanitizeJsonValue(protoPayload)).toThrow("Prototype pollution attempt blocked");
    expect(() => sanitizeJsonValue(ctorPayload)).toThrow("Prototype pollution attempt blocked");
    expect(() => sanitizeJsonValue({ nested: [{ prototype: 1 }] })).toThrow("Prototype pollution attempt blocked");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    const query: Record<string, string> = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/x", query)).toThrow("Prototype pollution attempt blocked");
    const params: Record<string, string> = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.resolvePath("/x/{vmName}", params)).toThrow("Prototype pollution attempt blocked");
    const protoQuery: Record<string, string> = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    const url = client.buildUrl("/x", protoQuery);
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("the MCP schema rejects polluting bodies before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ ...baseOptions, fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machines_create_or_update");
    if (!tool) {
      throw new Error("virtual_machines_create_or_update tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg",
      vmName: "vm-1",
      body: JSON.parse('{"constructor":{"prototype":{"admin":true}}}') as unknown,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("prototype-polluting key rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and invalid header names", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("plain value")).toBe("plain value");
    expect(() => sanitizeHeaderName("X Bad: Name")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Injected\r\n")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("blocks CRLF smuggled through the bearer token or a custom header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tokenClient = new OrchidClient({ ...baseOptions, fetch, token: "abc\r\nX-Evil: 1" });
    await expect(tokenClient.listUsages("westus")).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new OrchidClient({ ...baseOptions, fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(headerClient.listUsages("westus")).rejects.toThrow("Invalid CRLF sequence");
    const nameClient = new OrchidClient({ ...baseOptions, fetch, headers: { "X-Evil\r\n": "ok" } });
    await expect(nameClient.listUsages("westus")).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and payload denial-of-service", () => {
  test("bounded schemas reject oversized strings and complete quickly", () => {
    const started = Date.now();
    expect(safeString.safeParse(`${"a".repeat(5000)}!`).success).toBe(false);
    expect(safeString.safeParse("a".repeat(512)).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("rejects deeply nested and oversized JSON payloads", () => {
    const deep: unknown = JSON.parse(`${"[".repeat(40)}1${"]".repeat(40)}`) as unknown;
    expect(jsonDepth(deep)).toBeGreaterThan(12);
    expect(() => sanitizeJsonValue(deep)).toThrow("nesting too deep");
    const wide = { items: Array.from({ length: 4000 }, (_, index) => ({ index })) };
    expect(() => sanitizeJsonValue(wide)).toThrow("Payload too large");
    expect(() => sanitizeJsonValue({ ok: true })).not.toThrow();
  });

  test("MCP schemas reject pathological tool input without contacting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const deep = JSON.parse(`${"[".repeat(40)}1${"]".repeat(40)}`) as unknown;
    const deepResult = await server.callTool("virtual_machines_create_or_update", {
      resourceGroupName: "rg",
      vmName: "vm",
      body: { nested: deep },
    });
    expect(deepResult.isError).toBe(true);
    const longResult = await server.callTool("virtual_machines_get", {
      resourceGroupName: "r".repeat(1000),
      vmName: "vm",
    });
    expect(longResult.isError).toBe(true);
    const filterResult = await server.callTool("virtual_machines_list", {
      resourceGroupName: "rg",
      filter: "(".repeat(600),
    });
    expect(filterResult.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens from surfaced error messages", async () => {
    const leakingFetch: FetchLike = async () => {
      throw new Error(`connect failed for Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ ...baseOptions, fetch: leakingFetch });
    const error = await client.listUsages("westus").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[REDACTED]");
    }
    expect(redactSecrets(`Bearer ${TOKEN}`, [TOKEN])).toBe("Bearer [REDACTED]");
  });

  test("shares a single in-flight token refresh between concurrent requests", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new OrchidClient({
      ...baseOptions,
      fetch,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `fresh-${refreshes}`;
      },
    });
    await Promise.all([
      client.listUsages("westus"),
      client.listUsages("westus"),
      client.listUsages("westus"),
      client.listUsages("westus"),
    ]);
    expect(refreshes).toBe(1);
  });

  test("does not leak the token through an ApiError body path", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${TOKEN}` }, 401));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const result = await server.callTool("virtual_machines_list", { resourceGroupName: "rg" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    const error = await new OrchidClient({ ...baseOptions, fetch }).listUsages("westus").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain(TOKEN);
    }
  });
});
