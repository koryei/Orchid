import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
  type MediaListParams,
  type TagByIdParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_INPUT_DEPTH,
  assertSafeStructure,
  guardToolInput,
  redactSecrets,
  safeHeader,
  safeQueryValue,
  safeSegment,
  safeUrl,
  sanitizeRecord,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

/** Build hostile values without a suppression directive. */
function hostile<T>(source: string): T {
  return JSON.parse(source) as T;
}

const TRUSTED = "https://api.digitalmedia.hhs.gov";

describe("redteam: SSRF and origin override", () => {
  test("authority-looking paths can never change the origin", () => {
    const client = new OrchidClient();
    expect(client.buildUrl("/@evil.test/resources.json").origin).toBe(TRUSTED);
    expect(client.buildUrl("//evil.test/resources.json").origin).toBe(TRUSTED);
    expect(safeUrl(`${TRUSTED}/api/v2`, "/@evil.test/x.json").origin).toBe(TRUSTED);
    expect(() => client.buildUrl("/\\evil.test/resources.json")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/../evil.test/resources.json")).toThrow("Invalid endpoint path");
  });

  test("refuses absolute URLs in query values", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/resources.json", { redirect: "https://evil.test/steal" })).toThrow(
      "absolute or protocol-relative URL rejected"
    );
    expect(() => client.buildUrl("/resources.json", { next: "//evil.test" })).toThrow(
      "absolute or protocol-relative URL rejected"
    );
    expect(() => client.buildUrl("/resources.json", { next: "/\\evil.test" })).toThrow(
      "absolute or protocol-relative URL rejected"
    );
  });

  test("refuses base URLs with embedded credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://user:secret@api.digitalmedia.hhs.gov/api/v2" });
    expect(() => client.buildUrl("/resources.json")).toThrow("Base URL must not embed credentials");
  });

  test("keeps the request on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listSources({ sort: "name" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(TRUSTED);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, encoded dot-dot and encoded slashes in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const attacks = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "1/../../admin", "..\\admin"];
    for (const attack of attacks) {
      const params: TagByIdParams = { id: Number("1"), format: attack };
      await expect(client.getTag(params)).rejects.toThrow("Invalid path segment");
    }
    expect(calls).toHaveLength(0);
  });

  test("refuses control characters and oversized segments", () => {
    expect(() => safeSegment("1\u0000")).toThrow("Invalid path segment");
    expect(() => safeSegment("a".repeat(600))).toThrow("Invalid path segment");
    expect(() => safeSegment("1;rm -rf")).toThrow("Invalid path segment");
  });

  test("accepts ordinary identifiers", () => {
    expect(safeSegment(42)).toBe("42");
    expect(safeSegment("json")).toBe("json");
    expect(safeSegment("a-b_c.d~e")).toBe("a-b_c.d~e");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeRecord drops prototype keys", () => {
    const polluted = hostile<MediaListParams & Record<string, unknown>>(
      '{"max": 5, "__proto__": {"polluted": true}, "constructor": {"prototype": {"polluted": true}}}'
    );
    const clean = sanitizeRecord(polluted);
    expect(clean.max).toBe(5);
    expect(Object.keys(clean)).toEqual(["max"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("assertSafeStructure refuses __proto__ and constructor.prototype", () => {
    expect(() => assertSafeStructure(hostile('{"__proto__": {"polluted": true}}'))).toThrow(
      "prototype pollution key"
    );
    expect(() => assertSafeStructure(hostile('{"constructor": {"prototype": {"polluted": true}}}'))).toThrow(
      "prototype pollution key"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP list_media refuses a polluted payload before the SDK runs", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_media");
    if (!tool) {
      throw new Error("list_media tool missing");
    }
    const result = await tool.handler(hostile('{"__proto__": {"polluted": true}, "max": 3}'));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input rejected: prototype pollution key");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom headers before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.listSources()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("refuses header names that are not tokens and forbidden names", () => {
    expect(() => safeHeader("X-Bad Name", "v")).toThrow("Invalid header name");
    expect(() => safeHeader("Host", "evil.test")).toThrow("Forbidden header name");
    expect(() => safeHeader("X-Key", "a\u0000b")).toThrow("CRLF");
    expect(safeHeader("X-Key", "plain")).toEqual(["X-Key", "plain"]);
  });

  test("refuses CRLF in query values", () => {
    expect(() => safeQueryValue("q", "a\r\nSet-Cookie: x=1")).toThrow("control characters rejected");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("refuses deeply nested MCP input", () => {
    let nested: unknown = { id: 1 };
    for (let i = 0; i < MAX_INPUT_DEPTH + 4; i += 1) {
      nested = { child: nested };
    }
    expect(() => assertSafeStructure(nested)).toThrow("nesting too deep");
  });

  test("refuses oversized and cyclic payloads", () => {
    const wide = Array.from({ length: 6_000 }, (_, index) => ({ index }));
    expect(() => assertSafeStructure(wide)).toThrow("too many values");
    const cyclic: Record<string, unknown> = { id: 1 };
    cyclic.self = cyclic;
    expect(() => assertSafeStructure(cyclic)).toThrow("cyclic reference");
  });

  test("bounds free-form strings so a pathological input is rejected fast", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "search_media");
    if (!tool) {
      throw new Error("search_media tool missing");
    }
    const started = Date.now();
    const bomb = "a".repeat(50_000);
    expect(tool.inputSchema.safeParse({ q: bomb }).success).toBe(false);
    const syndicate = MCP_TOOLS.find((entry) => entry.name === "syndicate_media");
    if (!syndicate) {
      throw new Error("syndicate_media tool missing");
    }
    expect(syndicate.inputSchema.safeParse({ id: 1, format: "json", imageMargin: "0,".repeat(20_000) }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("guardToolInput reports invalid paths without echoing the payload", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_tag");
    if (!tool) {
      throw new Error("get_tag tool missing");
    }
    const result = guardToolInput(tool.inputSchema, { id: -1, format: "json" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("Invalid input for: id");
    }
    expect(guardToolInput(tool.inputSchema, { id: 3, format: "xml" }).ok).toBe(true);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redactSecrets removes bearer tokens and key/value pairs", () => {
    const redacted = redactSecrets("Authorization: Bearer supersecrettoken123");
    expect(redacted).not.toContain("supersecrettoken123");
    expect(redacted).toContain("[REDACTED]");
    expect(redactSecrets("api_key=abcdef123456")).not.toContain("abcdef123456");
  });

  test("error messages never contain the token", async () => {
    const token = "tok_live_9f8e7d6c5b4a";
    const { fetch } = mockFetch(() => json({ errorMessage: `bad token ${token}` }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listSources().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
  });

  test("concurrent 401s share exactly one token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((_url, _init, call) => (call <= 4 ? json({}, 401) : json([])));
    const client = createClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listSources(),
      client.listCampaigns(),
      client.listLanguages(),
      client.listMedia(),
    ]);
    expect(refreshes).toBe(1);
    expect(client.tokenRefreshes).toBe(1);
  });

  test("a failed refresh does not wedge the mutex", async () => {
    let attempts = 0;
    const client = createClient({
      fetch: mockFetch(() => json({}, 401)).fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: async () => {
        attempts += 1;
        throw new Error("refresh denied");
      },
    });
    const first = await client.listSources().catch((err: unknown) => err);
    const second = await client.listSources().catch((err: unknown) => err);
    expect(first instanceof ApiError).toBe(true);
    expect(second instanceof ApiError).toBe(true);
    expect(attempts).toBe(2);
  });

  test("unknown tool names are not echoed back", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("../../etc/passwd", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool");
  });

  test("safeUrl keeps the origin and encodes query values", () => {
    const url = safeUrl(`${TRUSTED}/api/v2`, "/resources.json", { q: "flu & covid" });
    expect(url.origin).toBe(TRUSTED);
    expect(url.searchParams.get("q")).toBe("flu & covid");
  });
});
