import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenAQClient,
  SDK_ENDPOINTS,
  isUnsafeHeader,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, sanitizeMcpInput } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("keeps every interpolated request on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: {}, results: [] }));
    const client = new OpenAQClient({ fetch, baseUrl: "https://api.openaq.test/root" });
    await client.countryV2("US");
    await client.tile(3, 4, 5);
    await client.sourceReadme("airnow");
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      const parsed = new URL(call.url);
      expect(parsed.origin).toBe("https://api.openaq.test");
      expect(parsed.pathname.startsWith("/root/")).toBe(true);
    }
  });

  test("rejects userinfo credentials and non-http schemes in the base URL", () => {
    expect(() => new OpenAQClient({ baseUrl: "https://user:secret@evil.test" })).toThrow(
      "Credentials in base URL are not allowed"
    );
    expect(() => new OpenAQClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/ping")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OpenAQClient({ baseUrl: "gopher://evil.test" }).buildUrl("/ping")).toThrow(
      "Unsupported protocol"
    );
  });

  test("path parameters cannot smuggle a scheme, authority or dot segment", async () => {
    const client = new OpenAQClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.sourceReadme("https://evil.test")).rejects.toThrow("Unsafe path parameter");
    await expect(client.countryV2("//evil.test")).rejects.toThrow("Unsafe path parameter");
    await expect(client.countryV2("@evil.test")).rejects.toThrow("Unsafe path parameter");
    expect(client.buildUrl("/v2/countries/{country_id}", { country_id: "US" }).origin).toBe(
      "http://openaq.local"
    );
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot segments, encoded dots and encoded slashes", async () => {
    const client = new OpenAQClient({ fetch: mockFetch(() => json({})).fetch });
    const payloads = ["../etc/passwd", "..%2fetc", "%2e%2e/secret", "a%2Fb", "a%5Cb", "..\\win", "a%00b"];
    for (const payload of payloads) {
      await expect(client.sourceReadme(payload)).rejects.toThrow("Unsafe path parameter");
    }
  });

  test("blocks traversal through vector-tile path parameters", () => {
    const client = new OpenAQClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.buildUrl("/v2/locations/tiles/{z}/{x}/{y}.pbf", { z: 1, x: 2, y: "../3" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/v2/locations/tiles/{z}/{x}/{y}.pbf", { z: "1", x: "2", y: "%2e%2e" })
    ).toThrow("Unsafe path parameter");
    expect(
      client.buildUrl("/v2/locations/tiles/{z}/{x}/{y}.pbf", { z: 1, x: 2, y: 3 }).pathname
    ).toBe("/v2/locations/tiles/1/2/3.pbf");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor query parameter names", async () => {
    const client = new OpenAQClient({ fetch: mockFetch(() => json({})).fetch });
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;
    await expect(client.citiesV2(protoPayload)).rejects.toThrow("Unsafe query parameter name");
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<
      string,
      string
    >;
    await expect(client.countriesV2(ctorPayload)).rejects.toThrow("Unsafe query parameter name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("strips polluting keys from parsed response bodies", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"results":[],"__proto__":{"polluted":true}}', { status: 200 })
    );
    const client = new OpenAQClient({ fetch });
    const result = (await client.summary()) as Record<string, unknown>;
    expect(Object.keys(result)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeMcpInput drops dangerous keys before Zod validation", () => {
    const payload = JSON.parse('{"limit":5,"__proto__":{"polluted":true}}') as unknown;
    const sanitized = sanitizeMcpInput(payload);
    expect(sanitized.ok).toBe(true);
    if (sanitized.ok) {
      expect(Object.keys(sanitized.value as Record<string, unknown>)).toEqual(["limit"]);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers and in bearer tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new OpenAQClient({
      fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.ping()).rejects.toThrow("Invalid CRLF sequence in header value");
    const tokenClient = new OpenAQClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => "abc\r\nX-Evil: 1",
    });
    await expect(tokenClient.ping()).rejects.toThrow("Invalid token received from provider");
  });

  test("isUnsafeHeader flags control characters and prototype keys", () => {
    expect(isUnsafeHeader("X-Ok", "value")).toBe(false);
    expect(isUnsafeHeader("X-Bad", "a\nb")).toBe(true);
    expect(isUnsafeHeader("X-Bad", "a\u0000b")).toBe(true);
    expect(isUnsafeHeader("__proto__", "value")).toBe(true);
    expect(isUnsafeHeader("Bad Name", "value")).toBe(true);
  });
});

describe("redteam: ReDoS and payload DoS", () => {
  test("rejects deeply nested JSON responses without recursing", async () => {
    const deep = "[".repeat(200) + "]".repeat(200);
    const { fetch } = mockFetch(() => new Response(deep, { status: 200 }));
    const client = new OpenAQClient({ fetch, maxRetries: 0 });
    await expect(client.summary()).rejects.toThrow("Malformed JSON response");
  });

  test("caps oversized response bodies", async () => {
    const big = "x".repeat(4096);
    const { fetch } = mockFetch(() => new Response(big, { status: 200 }));
    const client = new OpenAQClient({ fetch, maxRetries: 0, maxResponseBytes: 1024 });
    await expect(client.tileViewer()).rejects.toThrow("Response body exceeds 1024 bytes");
  });

  test("validates hostile coordinate and long string inputs quickly", () => {
    const server = createMcpServer(new OpenAQClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.name === "list_measurements_v1");
    if (!tool) {
      throw new Error("measurements tool missing");
    }
    const evilCoordinates = `${"1".repeat(50_000)},${"2".repeat(50_000)}`;
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ coordinates: evilCoordinates });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(250);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("rejects oversized and deeply nested MCP inputs", async () => {
    const server = createMcpServer(new OpenAQClient({ fetch: mockFetch(() => json({})).fetch }));
    const oversized = await server.callTool("list_cities_v2", { city: ["a".repeat(300)] });
    expect(oversized.isError).toBe(true);
    const nested = JSON.parse("[".repeat(40) + "]".repeat(40)) as unknown;
    const deepResult = sanitizeMcpInput(nested);
    expect(deepResult.ok).toBe(false);
    const huge = await server.callTool("list_cities_v2", {
      city: Array.from({ length: 500 }, () => "x"),
    });
    expect(huge.isError).toBe(true);
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("redacts tokens from error messages and bodies", () => {
    expect(redactSecrets("Authorization: Bearer sk-live-SECRET12345")).not.toContain("SECRET12345");
    expect(redactSecrets("?api_key=abc123&x=1")).not.toContain("abc123");
    expect(redactSecrets("Bearer ghpABCDEFGH1234")).not.toContain("ghpABCDEFGH1234");
  });

  test("does not leak the bearer token through ApiError", async () => {
    const { fetch } = mockFetch(() => json({ detail: "denied for Bearer super-secret-token" }, 401));
    const client = new OpenAQClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => "super-secret-token",
    });
    const error = await client.summary().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const serialized = `${error.message} ${JSON.stringify(error.body)}`;
      expect(serialized).not.toContain("super-secret-token");
    }
  });

  test("deduplicates concurrent token refreshes", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ meta: {} }));
    const client = new OpenAQClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "shared-token";
      },
    });
    await Promise.all([client.summary(), client.ping(), client.models(), client.manufacturers()]);
    expect(refreshes).toBe(1);
    await expect(client.getToken()).resolves.toBe("shared-token");
  });

  test("retries a failed refresh instead of caching the rejection", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ meta: {} }));
    const client = new OpenAQClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered-token";
      },
    });
    await expect(client.summary()).rejects.toThrow("refresh failed");
    await expect(client.summary()).resolves.toEqual({ meta: {} });
    expect(attempts).toBe(2);
    await expect(client.getToken()).resolves.toBe("recovered-token");
  });

  test("drops the cached token after invalidation", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json({ meta: {} }));
    const client = new OpenAQClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.summary();
    client.invalidateToken();
    await client.summary();
    expect(issued).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("MCP error results never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ detail: "bad Bearer mcp-secret" }, 403));
    const tools = createMcpTools(
      new OpenAQClient({ fetch, maxRetries: 0, tokenProvider: async () => "mcp-secret" })
    );
    const tool = tools.find((entry) => entry.name === "get_summary");
    if (!tool) {
      throw new Error("summary tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("mcp-secret");
  });
});
