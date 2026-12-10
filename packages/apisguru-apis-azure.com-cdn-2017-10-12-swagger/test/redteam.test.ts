import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  encodeSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQueryKey,
  sanitizeQueryValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, inspectInput } from "../src/mcp";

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

const PROFILE_PARAMS = { subscriptionId: "sub", resourceGroupName: "RG", profileName: "profile1" };

describe("redteam: SSRF and origin override", () => {
  test("blocks absolute URL overrides smuggled through a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.profilesGet({ ...PROFILE_PARAMS, profileName: "https://evil.test/pwn" })
    ).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
    expect(client.baseUrl).toBe("https://management.azure.com");
  });

  test("never lets a path or base URL move the request off the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const sneaky = client.buildUrl("//evil.test/providers/Microsoft.Cdn/operations");
    expect(sneaky.origin).toBe("https://management.azure.com");
    expect(sneaky.host).toBe("management.azure.com");
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Unsupported protocol");
  });

  test("never forwards userinfo or a foreign host in the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.profilesList({ subscriptionId: "sub" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
  });
});

describe("redteam: path traversal", () => {
  test("rejects ../, %2e%2e, encoded slashes and backslashes", () => {
    const vectors = ["../../etc/passwd", "%2e%2e%2fsecrets", "a%2Fb", "a%5Cb", "..\\windows", "a/b"];
    for (const vector of vectors) {
      expect(() => encodeSegment(vector, "profileName")).toThrow("Path traversal blocked");
    }
  });

  test("rejects control characters and oversized segments", () => {
    expect(() => encodeSegment("bad\u0000name", "profileName")).toThrow("Control character");
    expect(() => encodeSegment("x".repeat(257), "profileName")).toThrow("maximum accepted length");
    expect(() => encodeSegment("", "profileName")).toThrow("Missing required path parameter");
  });

  test("encodes benign segments so they stay inside one path component", () => {
    expect(encodeSegment("profile 1", "profileName")).toBe("profile%201");
    expect(encodeSegment("a.b(c)", "profileName")).toBe("a.b(c)");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__, constructor and prototype keys from JSON bodies", () => {
    const polluted = JSON.parse('{"safe":1,"__proto__":{"polluted":true},"constructor":{"x":1}}');
    const clean = sanitizeJson(polluted) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });

  test("does not pollute the prototype of the serialized request body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const payload = JSON.parse('{"tags":{"__proto__":{"isAdmin":true},"env":"test"}}');
    await client.profilesUpdate(PROFILE_PARAMS, payload);
    const sent = calls[0]?.body ?? "{}";
    expect(sent.includes("__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(JSON.parse(sent)).toEqual({ tags: { env: "test" } });
  });

  test("rejects prototype-polluting query parameter names", () => {
    expect(() => sanitizeQueryKey("__proto__")).toThrow("Invalid query parameter name");
    expect(() => sanitizeQueryKey("constructor")).toThrow("Invalid query parameter name");
    expect(() => sanitizeQueryKey("api version")).toThrow("Invalid query parameter name");
    expect(sanitizeQueryKey("api-version")).toBe("api-version");
  });

  test("inspectInput refuses polluting keys in MCP tool input", async () => {
    const polluted = JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>;
    expect(inspectInput(polluted).ok).toBe(false);
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("profiles_get", polluted);
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, LF and NUL in header values", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("Bearer abc")).toBe("Bearer abc");
  });

  test("rejects malformed header names", () => {
    expect(() => sanitizeHeaderName("X-Bad Header")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Bad:\r\nY")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("blocks CRLF injection through the bearer token", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("blocks CRLF injection through query parameter values", () => {
    expect(() => sanitizeQueryValue("1.0\r\nHost: evil")).toThrow("Control character");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations", { "api-version": "a\r\nb" })).toThrow(
      "Control character"
    );
  });
});

describe("redteam: ReDoS and oversized payload denial of service", () => {
  test("rejects deeply nested JSON payloads before serialization", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    expect(() => sanitizeJson(nested)).toThrow("JSON payload nesting too deep");
  });

  test("rejects deeply nested MCP input without recursing into Zod", () => {
    let nested: Record<string, unknown> = { value: "leaf" };
    for (let i = 0; i < 20; i += 1) {
      nested = { child: nested };
    }
    expect(inspectInput(nested).ok).toBe(false);
  });

  test("rejects oversized MCP input documents", () => {
    const huge = { subscriptionId: "s", blob: "x".repeat(1_200_000) };
    expect(inspectInput(huge).ok).toBe(false);
  });

  test("bounds long path parameters in linear time", () => {
    const started = Date.now();
    const hostile = `${"a".repeat(200_000)}..`;
    expect(() => encodeSegment(hostile, "profileName")).toThrow("maximum accepted length");
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("rejects oversized response bodies", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(9 * 1024 * 1024), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("exceeds the maximum accepted length");
  });

  test("MCP schemas bound every free-form string field", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.name === "profiles_get");
    if (!tool) {
      throw new Error("profiles_get tool missing");
    }
    const parsed = tool.inputSchema.safeParse({ ...PROFILE_PARAMS, profileName: "x".repeat(5000) });
    expect(parsed.success).toBe(false);
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redacts bearer credentials from error messages", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "super-secret-token", maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes("super-secret-token")).toBe(false);
  });

  test("redacts the token echoed by a malformed response body", async () => {
    const { fetch } = mockFetch(() => new Response("{bad json super-secret-token", { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "super-secret-token", maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const body = String(error.body);
      expect(body.includes("super-secret-token")).toBe(false);
      expect(body.includes("[redacted]")).toBe(true);
    }
  });

  test("redactSecrets masks bare bearer strings", () => {
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toBe("Authorization: Bearer [redacted]");
  });

  test("coalesces concurrent token refreshes into a single provider call", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.profilesList({ subscriptionId: "sub" }),
      client.profilesList({ subscriptionId: "sub" }),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failing refresh does not wedge later requests", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    await expect(client.profilesList({ subscriptionId: "sub" })).rejects.toThrow("refresh failed");
    await expect(client.profilesList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(client.currentToken()).toBe("token-ok");
  });

  test("MCP error results never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const tools = createMcpTools(new OrchidClient({ fetch, accessToken: "leaky-token-value", maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "profiles_get");
    if (!tool) {
      throw new Error("profiles_get tool missing");
    }
    const result = await tool.handler(PROFILE_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("leaky-token-value")).toBe(false);
  });
});
