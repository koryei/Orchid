import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { SECURE_MCP_TOOLS, SecureClient, createSecureMcpServer } from "../src/hardened";
import { MCP_TOOLS } from "../src/mcp";
import {
  MAX_PARAM_LENGTH,
  assertSafeInput,
  assertSafePathValue,
  hasPollutingKey,
  keepsPathPrefix,
  redactSecrets,
  sanitizeHeaderValue,
  valueDepth,
} from "../src/security";

const SECRET = "super-secret-subscription-key";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(body: unknown = []): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function pollutingPayload(): unknown {
  return JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}');
}

function deeplyNestedPayload(): unknown {
  return JSON.parse(`${"[".repeat(40)}{"a":1}${"]".repeat(40)}`);
}

describe("redteam: SSRF and origin override", () => {
  test("an absolute URL smuggled through a path parameter cannot change the origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SecureClient({ fetch });
    expect(() => client.buildUrl("/{format}/teams", { format: "//evil.test/x" })).toThrow(/traversal|absolute/);
    expect(() =>
      client.buildUrl("/{format}/players/{team}", { format: "JSON", team: "https://evil.test/steal" })
    ).toThrow(/traversal|absolute/);
    expect(calls).toHaveLength(0);
  });

  test("a non-http(s) or credential-bearing base URL is refused", () => {
    expect(() => new SecureClient({ baseUrl: "ftp://evil.test/v3" })).toThrow("Unsupported protocol");
    expect(() => new SecureClient({ baseUrl: "https://user:pass@evil.test/v3" })).toThrow(/credentials/);
    expect(() => new SecureClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
    expect(new SecureClient({ baseUrl: "https://azure-api.sportsdata.io/v3/nba/scores" })).toBeDefined();
  });

  test("the resolved URL always keeps the configured origin and path prefix", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SecureClient({ fetch });
    const url = client.buildUrl("/{format}/Games/{season}", { format: "JSON", season: "2019" });
    expect(url.origin).toBe("https://azure-api.sportsdata.io");
    expect(url.pathname).toBe("/v3/nba/scores/JSON/Games/2019");
    expect(keepsPathPrefix(url.pathname, "/v3/nba/scores")).toBe(true);
    expect(keepsPathPrefix("/v3/nba/scores/../../admin", "/v3/nba/scores")).toBe(false);
    await client.teamsActive();
    expect(calls).toHaveLength(1);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are rejected", () => {
    const hostile = [
      "..",
      "../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%2E%2E",
      "a/../../b",
      "..\\windows",
      "%252e%252e",
    ];
    for (const value of hostile) {
      expect(() => assertSafePathValue("team", value)).toThrow();
    }
  });

  test("traversal never reaches fetch through the SDK", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SecureClient({ fetch });
    await expect(client.playersByTeam({ team: "../../admin" })).rejects.toThrow("traversal segment");
    await expect(client.playersByTeam({ team: "%2e%2e%2fadmin" })).rejects.toThrow("traversal segment");
    expect(calls).toHaveLength(0);
  });

  test("legitimate path values are still accepted and encoded", () => {
    expect(assertSafePathValue("season", "2019POST")).toBe("2019POST");
    expect(assertSafePathValue("date", "2015-JUL-31")).toBe("2015-JUL-31");
    const client = new SecureClient();
    expect(client.buildUrl("/{format}/GamesByDate/{date}", { format: "JSON", date: "2015-JUL-31" }).pathname).toBe(
      "/v3/nba/scores/JSON/GamesByDate/2015-JUL-31"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are detected in parsed JSON payloads", () => {
    expect(hasPollutingKey(pollutingPayload())).toBe(true);
    expect(hasPollutingKey({ season: "2019" })).toBe(false);
    expect(() => assertSafeInput(pollutingPayload())).toThrow("Prototype pollution key rejected");
  });

  test("constructor.prototype reachable through a nested array is rejected", () => {
    const payload = JSON.parse('[{"ok":1},{"constructor":{"prototype":{"isAdmin":true}}}]');
    expect(() => assertSafeInput(payload)).toThrow("Prototype pollution key rejected");
  });

  test("the hardened MCP schema refuses polluting input and leaves the object untouched", () => {
    const tool = SECURE_MCP_TOOLS.find((entry) => entry.name === "standings");
    if (!tool) {
      throw new Error("standings tool missing");
    }
    const parsed = tool.inputSchema.safeParse(pollutingPayload());
    expect(parsed.success).toBe(false);
    const clean = tool.inputSchema.safeParse({ season: "2019" });
    expect(clean.success).toBe(true);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(probe.isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF, bare LF, bare CR and NUL are rejected in header values", () => {
    for (const value of ["a\r\nX-Evil: 1", "a\nX-Evil: 1", "a\rX-Evil: 1", "a\u0000b"]) {
      expect(() => sanitizeHeaderValue(value)).toThrow("CRLF");
    }
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });

  test("injected auth headers never reach fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SecureClient({
      fetch,
      apiKey: `${SECRET}\r\nX-Injected: 1`,
    });
    await expect(client.teamsActive()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });

  test("custom header injection is refused as well", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SecureClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.teamsActive()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested MCP input is rejected without stack exhaustion", () => {
    const nested = deeplyNestedPayload();
    expect(valueDepth(nested)).toBeGreaterThan(6);
    expect(() => assertSafeInput(nested)).toThrow(/nesting/);
    const tool = SECURE_MCP_TOOLS.find((entry) => entry.name === "news");
    if (!tool) {
      throw new Error("news tool missing");
    }
    expect(tool.inputSchema.safeParse(nested).success).toBe(false);
  });

  test("oversized and catastrophically repeated parameters are rejected", () => {
    expect(() => assertSafeInput({ season: "a".repeat(20_000) })).toThrow(/characters/);
    expect(() => assertSafeInput({ season: `${"a".repeat(500)}!` })).toThrow(/repeated run/);
    const client = new SecureClient();
    expect(() => client.buildUrl("/{format}/Games/{season}", { format: "JSON", season: "9".repeat(MAX_PARAM_LENGTH + 1) })).toThrow(
      /exceeds/
    );
    expect(() => client.buildUrl("/{format}/teams", { format: "J".repeat(200) })).toThrow(/repeated run/);
    expect(() => client.buildUrl("/{format}/teams", { format: "JSON" }, { key: "k".repeat(600) })).toThrow(/exceeds/);
  });

  test("parameter flooding is capped", () => {
    const client = new SecureClient();
    const params: Record<string, string> = {};
    for (let i = 0; i < 40; i += 1) {
      params[`p${i}`] = "v";
    }
    expect(() => client.buildUrl("/{format}/teams", params)).toThrow(/Too many path parameters/);
  });
});

describe("redteam: token leakage and refresh race", () => {
  test("secrets are redacted from error text", () => {
    const headerLeak = redactSecrets(`Request failed: Ocp-Apim-Subscription-Key: ${SECRET}`);
    const queryLeak = redactSecrets(`GET https://azure-api.sportsdata.io/v3/nba/scores/JSON/teams?key=${SECRET}`);
    const authLeak = redactSecrets(`Authorization: Bearer ${SECRET}`);
    for (const text of [headerLeak, queryLeak, authLeak]) {
      expect(text).not.toContain(SECRET);
      expect(text).toContain("[REDACTED]");
    }
  });

  test("tool errors never echo the subscription key", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Ocp-Apim-Subscription-Key: ${SECRET}`);
    };
    const server = createSecureMcpServer(new SecureClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("teams_active", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET);
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent refreshes do not leak or cross-contaminate the key", async () => {
    const { fetch, calls } = mockFetch([]);
    const client = new SecureClient({ fetch, apiKey: SECRET });
    await Promise.all([client.teamsActive(), client.teamsActive(), client.teamsAll()]);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Ocp-Apim-Subscription-Key")).toBe(SECRET);
      expect(call.headers.get("X-Injected")).toBeNull();
      expect(call.url).not.toContain(SECRET);
    }
  });

  test("the hardened catalogue still covers every endpoint of the public one", () => {
    expect(SECURE_MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)
    );
    expect(SECURE_MCP_TOOLS.every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
    const plain = new OrchidClient();
    expect(new SecureClient().baseUrl).toBe(plain.baseUrl);
  });
});
