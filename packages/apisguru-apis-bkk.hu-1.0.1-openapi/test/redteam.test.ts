import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects path parameters that would escape onto another host", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "https://evil.test",
      "//evil.test",
      "otp/../../..//evil.test",
      "..%2F..%2F..%2F%2Fevil.test",
    ]) {
      expect(() =>
        client.buildUrl("/{dialect}/api/where/statistics", { dialect: hostile })
      ).toThrow();
    }
    const url = client.buildUrl("/{dialect}/api/where/statistics", { dialect: "otp" });
    expect(url.origin).toBe("https://futar.bkk.hu");
    expect(url.pathname).toBe("/api/query/v1/ws/otp/api/where/statistics");
  });

  test("rejects credentialed base URLs and non-http protocols", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@evil.test" }).buildUrl("/{dialect}/x", {
        dialect: "otp",
      })
    ).toThrow("Credentials embedded in base URL are rejected");
    expect(() =>
      new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/{dialect}/x", {
        dialect: "otp",
      })
    ).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("blocks raw, encoded and double-encoded traversal segments", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "../etc",
      "..",
      "%2e%2e",
      "%2E%2E%2F",
      "%252e%252e%252f",
      "a/b",
      "a%2Fb",
      "a%5Cb",
      "a%00b",
      "a\nb",
    ]) {
      expect(() =>
        client.buildUrl("/{dialect}/api/where/statistics", { dialect: hostile })
      ).toThrow("Unsafe path parameter");
    }
    const ok = client.buildUrl("/{dialect}/api/where/statistics", { dialect: "mobile" });
    expect(ok.pathname).toBe("/api/query/v1/ws/mobile/api/where/statistics");
  });

  test("rejects malformed percent-encoding instead of passing it through", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/{dialect}/api/where/statistics", { dialect: "%zz" })
    ).toThrow("Malformed percent-encoding in path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ and constructor keys from JSON request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK" }));
    const client = new OrchidClient({ fetch });
    await client.searchForOnboardDepartVehicles({
      dialect: "otp",
      positions: [JSON.parse('{"lat":1,"lon":2,"timestamp":3,"__proto__":{"polluted":true}}')],
    });
    const body = JSON.parse(calls[0]?.body ?? "[]") as Record<string, unknown>[];
    expect(Object.keys(body[0] ?? {}).sort()).toEqual(["lat", "lon", "timestamp"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses prototype-polluting query keys", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() =>
      client.buildUrl("/{dialect}/api/where/statistics", { dialect: "otp" }, query)
    ).toThrow("Refusing prototype-polluting query key");
  });

  test("MCP inspectInput rejects polluted objects before schema parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool(
      "get_statistics",
      JSON.parse('{"dialect":"otp","__proto__":{"isError":false}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key in input");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in If-Modified-Since and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getVehiclesForStop({
        dialect: "otp",
        stopId: "BKK_F01081",
        ifModifiedSinceHeader: "Fri, 21 Jan 2022 09:48:43 GMT\r\nX-Injected: yes",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
    const hostileHeaders = new OrchidClient({
      fetch,
      headers: { "X-Trace": "value\nSet-Cookie: admin=1" },
    });
    await expect(hostileHeaders.getStatistics({ dialect: "otp" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects header names containing separators or prototype keys", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad: Name": "value" } });
    await expect(client.getStatistics({ dialect: "otp" })).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS and oversized payload denial of service", () => {
  test("oversized strings and arrays are rejected by bounded Zod schemas", () => {
    const statistics = MCP_TOOLS.find((tool) => tool.name === "get_statistics");
    if (!statistics) {
      throw new Error("get_statistics tool missing");
    }
    const huge = "a".repeat(4096);
    expect(statistics.inputSchema.safeParse({ dialect: "otp", appVersion: huge }).success).toBe(false);
    const vehicles = MCP_TOOLS.find((tool) => tool.name === "get_vehicles_for_route");
    if (!vehicles) {
      throw new Error("get_vehicles_for_route tool missing");
    }
    const manyIds = Array.from({ length: 500 }, (_value, index) => `BKK_${index}`);
    expect(vehicles.inputSchema.safeParse({ dialect: "otp", routeId: manyIds }).success).toBe(false);
  });

  test("deeply nested input is rejected without overflowing the stack", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested: Record<string, unknown> = { value: 1 };
    for (let depth = 0; depth < 400; depth += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("get_statistics", { dialect: "otp", ...nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting exceeds the allowed depth");
  });

  test("oversized HTTP response bodies are refused", async () => {
    const { fetch } = mockFetch(
      () => new Response("x".repeat(2048), { status: 200, headers: { "Content-Length": "2048" } })
    );
    const client = new OrchidClient({ fetch, maxResponseBytes: 256, maxRetries: 0 });
    const error = await client.getStatistics({ dialect: "otp" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body exceeds size limit");
    }
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("API keys are redacted from error messages", async () => {
    const secret = "super-secret-key-123";
    const { fetch } = mockFetch(
      () => json({ message: `invalid key ${secret}` }, 403)
    );
    const client = new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.getStatistics({ dialect: "otp" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toBe("HTTP 403 for GET /{dialect}/api/where/statistics");
    }
  });

  test("network errors never echo the API key", async () => {
    const secret = "another-secret-key";
    const fetchImpl: FetchLike = async (input) => {
      throw new Error(`connect failed for ${String(input)} key=${secret}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 0 });
    const error = await client.getStatistics({ dialect: "otp" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent 401s share a single in-flight key refresh", async () => {
    let refreshes = 0;
    let currentKey = "expired-key";
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("key") === "fresh-key" ? json({ status: "OK" }) : json({ message: "expired" }, 401)
    );
    const client = new OrchidClient({
      fetch,
      apiKey: currentKey,
      maxRetries: 1,
      refreshApiKey: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        currentKey = "fresh-key";
        return currentKey;
      },
    });
    const results = await Promise.all([
      client.getStatistics({ dialect: "otp" }),
      client.getStatistics({ dialect: "otp" }),
      client.getStatistics({ dialect: "otp" }),
    ]);
    expect(refreshes).toBe(1);
    expect(results.every((result) => result.status === "OK")).toBe(true);
    expect(calls.filter((call) => call.url.searchParams.get("key") === "fresh-key")).toHaveLength(3);
  });

  test("MCP error results keep the status prefix without leaking the key", async () => {
    const secret = "mcp-secret-key";
    const tools = createMcpTools(
      new OrchidClient({ fetch: mockFetch(() => json({ message: "bad key" }, 401)).fetch, apiKey: secret, maxRetries: 0 })
    );
    const tool = tools.find((entry) => entry.name === "get_statistics");
    if (!tool) {
      throw new Error("get_statistics tool missing");
    }
    const result = await tool.handler({ dialect: "otp" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });
});
