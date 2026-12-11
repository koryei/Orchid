import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type QueryValue } from "../src/client";
import { createMcpTools } from "../src/mcp";
import {
  MAX_PATH_PARAM_LENGTH,
  assertSafeJson,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/security";

const SUB = "subid";
const RG = "rg1";
const CIRCUIT = "circuitName";
const TOKEN = "super-secret-bearer-token-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("redteam: SSRF and origin override", () => {
  test("base URL userinfo, path override and query smuggling are refused", async () => {
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com@evil.example.test" }).buildUrl("/x")).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com/a//b" }).buildUrl("/x")).toThrow(
      "Base URL path is unsafe"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?next=evil" }).buildUrl("/x")).toThrow(
      "Base URL must not contain a query string or fragment"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "//evil.example.test/steal")).rejects.toThrow(
      "URL path override blocked (SSRF)"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded, double-encoded and slash variants never reach the URL", () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const hostile = [
      "..",
      "../../etc/passwd",
      "%2e%2e%2f",
      "%2E%2E%5C",
      "%252e%252e%252f",
      "a/b",
      "a%2Fb",
      "a\\b",
      "a%00b",
      "a\r\nb",
    ];
    for (const value of hostile) {
      expect(() => client.circuits.get(SUB, RG, value)).toThrow();
    }
    expect(calls).toHaveLength(0);
    expect(() => sanitizePathParam("%zz")).toThrow("Malformed percent-encoding in path parameter");
    expect(() => sanitizePathParam("a".repeat(MAX_PATH_PARAM_LENGTH + 1))).toThrow(
      `Path parameter exceeds ${MAX_PATH_PARAM_LENGTH} characters`
    );
    expect(sanitizePathParam("circuit-1")).toBe("circuit-1");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are rejected in bodies, query and MCP tags", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const pollutedBody: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(client.circuits.createOrUpdate(SUB, RG, CIRCUIT, pollutedBody as never)).rejects.toThrow(
      "Prototype-polluting key rejected"
    );
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, pollutedQuery)).toThrow("Unsafe query parameter name");
    expect(() => assertSafeJson(JSON.parse('{"constructor":{"prototype":{"admin":true}}}'))).toThrow(
      "Prototype-polluting key rejected"
    );
    const tools = createMcpTools(client);
    const tags = tools.find((entry) => entry.name === "express_route_circuits_update_tags");
    if (!tags) {
      throw new Error("tags tool missing");
    }
    const result = await tags.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      body: JSON.parse('{"tags":{"__proto__":"owned"}}'),
    });
    expect(result.isError).toBe(true);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(probe.admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names, header values and tokens cannot smuggle headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(
      new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } }).circuits.listAll(SUB)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new OrchidClient({ fetch, headers: { "X-Bad\r\nInjected": "1" } }).circuits.listAll(SUB)
    ).rejects.toThrow("Invalid header name");
    await expect(new OrchidClient({ fetch, token: `${TOKEN}\r\nX-Evil: 1` }).circuits.listAll(SUB)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
    expect(() => sanitizeHeaderName("X-Ok")).not.toThrow();
    expect(() => sanitizeHeaderValue("plain value")).not.toThrow();
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("Zod MCP schemas reject oversize and depth bombs in linear time", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((tool) => tool.name === "express_route_circuits_get");
    if (!entry) {
      throw new Error("circuit get tool missing");
    }
    const started = performance.now();
    const oversized = await entry.handler({
      subscriptionId: "a".repeat(1_000_000),
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(oversized.isError).toBe(true);
    let deep: Record<string, unknown> = { value: 1 };
    for (let index = 0; index < 20_000; index += 1) {
      deep = { child: deep };
    }
    const nested = await entry.handler(deep);
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("maximum nesting depth");
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(2_000);
    expect(() => sanitizePathParam("%2e".repeat(85))).toThrow("Unsafe path parameter");
  });
});

describe("redteam: credential leakage", () => {
  test("tokens never appear in error messages or parsed error bodies", async () => {
    const { fetch } = mockFetch(() => json({ message: `invalid token ${TOKEN}` }, 401));
    const client = new OrchidClient({ fetch, token: TOKEN, maxRetries: 0 });
    const failure = await client.circuits.listAll(SUB).catch((error: unknown) => error);
    expect(failure instanceof ApiError).toBe(true);
    if (failure instanceof ApiError) {
      expect(failure.message.includes(TOKEN)).toBe(false);
      expect(JSON.stringify(failure.body).includes(TOKEN)).toBe(false);
    }
    const throwing: FetchLike = () => Promise.reject(new Error(`upstream said Bearer ${TOKEN}`));
    const throwingClient = new OrchidClient({ fetch: throwing, token: TOKEN, maxRetries: 0 });
    const thrown = await throwingClient.circuits.listAll(SUB).catch((error: unknown) => error);
    expect(thrown instanceof Error).toBe(true);
    if (thrown instanceof Error) {
      expect(thrown.message.includes(TOKEN)).toBe(false);
      expect(thrown.message).toContain("[redacted]");
    }
  });
});

describe("redteam: concurrent OAuth refresh race", () => {
  test("five concurrent calls share exactly one token refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await Promise.resolve();
      return `tok-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: provider });
    await Promise.all(Array.from({ length: 5 }, () => client.circuits.listAll(SUB)));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer tok-1");
    }
    await client.circuits.listAll(SUB);
    expect(refreshes).toBe(2);
  });
});
