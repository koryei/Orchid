import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IntuneClient,
  type AndroidMamPolicy,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { assertSafeJson, redactSecrets } from "../src/security";

interface Recorded {
  url: string;
  method: string;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET" });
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

const collection = { value: [{ id: "1", name: "first" }] };

function toolByName(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`missing tool ${name}`);
  }
  return tool;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative paths cannot move the request origin", () => {
    const client = new IntuneClient();
    const url = client.buildUrl("//evil.example/collect");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("//evil.example/collect");
  });

  test("non-http base URLs and backslash separators are refused", () => {
    expect(() => new IntuneClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new IntuneClient().buildUrl("/\\evil.example")).toThrow("control or separator");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot segments in path parameters are refused before any request", () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch });
    expect(() => client.getApps("../admin")).toThrow("path traversal");
    expect(calls).toHaveLength(0);
  });

  test("percent-encoded and double-encoded separators are refused", () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch });
    expect(() => client.getApps("%2e%2e%2fadmin")).toThrow("traversal or separator");
    expect(() => client.getApps("%252e%252e%252fadmin")).toThrow("traversal or separator");
    expect(() => client.getApps("policy%2F..%2Fsecret")).toThrow("traversal or separator");
    expect(calls).toHaveLength(0);
  });

  test("backslashes and drive letters are refused", () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch });
    expect(() => client.getApps("tenant\\admin")).toThrow("separator injection");
    expect(() => client.getApps("C:/windows")).toThrow("drive-letter");
  });

  test("traversal inside a raw buildUrl path is refused", () => {
    const client = new IntuneClient();
    expect(() => client.buildUrl("/providers/Microsoft.Intune/locations/../../secrets")).toThrow(
      "Path traversal blocked"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON bodies carrying __proto__ are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "p1" }));
    const client = new IntuneClient({ fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}') as unknown as AndroidMamPolicy;
    await expect(client.androidCreateOrUpdatePolicy("tenant", "policy", polluted)).rejects.toThrow(
      "prototype pollution"
    );
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.isAdmin).toBeUndefined();
  });

  test("constructor.prototype payloads are refused", async () => {
    const { fetch } = mockFetch(() => json({ id: "p1" }));
    const client = new IntuneClient({ fetch });
    const polluted = JSON.parse(
      '{"properties":{"constructor":{"prototype":{"isAdmin":true}}}}'
    ) as unknown as AndroidMamPolicy;
    await expect(client.androidCreateOrUpdatePolicy("tenant", "policy", polluted)).rejects.toThrow(
      "prototype pollution"
    );
    const probe: Record<string, unknown> = {};
    expect(probe.isAdmin).toBeUndefined();
  });

  test("MCP strict schemas reject __proto__ keys", () => {
    const payload = JSON.parse('{"hostName":"tenant","__proto__":{"polluted":true}}');
    expect(toolByName("get_apps").inputSchema.safeParse(payload).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in header values is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch, maxRetries: 0, headers: { "X-Token": "abc\r\nX-Injected: 1" } });
    await expect(client.getLocations()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("malformed header names are refused", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch, maxRetries: 0, headers: { "X-Bad Name": "value" } });
    await expect(client.getLocations()).rejects.toThrow("Invalid header name");
  });

  test("CRLF inside path parameters is refused", () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new IntuneClient({ fetch });
    expect(() => client.getApps("tenant\r\nSet-Cookie: x=1")).toThrow("control characters");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized identifiers fail schema validation", () => {
    expect(toolByName("get_apps").inputSchema.safeParse({ hostName: "a".repeat(4096) }).success).toBe(false);
    expect(toolByName("get_apps").inputSchema.safeParse({ hostName: "tenant", filter: "f".repeat(4096) }).success).toBe(
      false
    );
  });

  test("deeply nested payloads are rejected quickly", async () => {
    const depth = 40;
    const deep = JSON.parse(`${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`);
    const started = Date.now();
    const result = await toolByName("get_apps").handler(deep);
    const elapsed = Date.now() - started;
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth");
    expect(elapsed).toBeLessThan(2000);
  });

  test("assertSafeJson rejects cyclic and oversized structures", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow("cyclic reference");
    const wide: number[] = Array.from({ length: 6000 }, (_value, index) => index);
    expect(() => assertSafeJson({ wide })).toThrow("exceeds");
  });

  test("secret redaction stays linear on adversarial input", () => {
    const token = "a.".repeat(5000);
    const started = Date.now();
    const redacted = redactSecrets(`Bearer ${token}`);
    const elapsed = Date.now() - started;
    expect(redacted.includes(token)).toBe(false);
    expect(redacted.includes("[redacted]")).toBe(true);
    expect(redacted.length).toBeLessThan(64);
    expect(elapsed).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("ApiError never echoes a bearer token", () => {
    const secret = "b".repeat(40);
    const error = new ApiError(`request failed with Bearer ${secret}`, 401, { token: secret });
    expect(error.message.includes(secret)).toBe(false);
    expect(error.message.includes("[redacted]")).toBe(true);
    expect(error.status).toBe(401);
  });

  test("MCP tool errors never echo an api key", async () => {
    const secret = `sk_${"a".repeat(24)}`;
    const server = createMcpServer(
      new IntuneClient({
        maxRetries: 0,
        fetch: async () => {
          throw new Error(`upstream rejected credential ${secret}`);
        },
      })
    );
    const result = await server.callTool("get_locations", {});
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").includes(secret)).toBe(false);
  });

  test("concurrent requests keep independent abort signals", async () => {
    const pending: ((value: Response) => void)[] = [];
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        pending.push(resolve);
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new IntuneClient({ fetch: fetchImpl, maxRetries: 0 });
    const controller = new AbortController();
    const first = client.getLocations({}, { signal: controller.signal });
    const second = client.getLocations();
    controller.abort();
    await expect(first).rejects.toThrow("aborted");
    pending[pending.length - 1]?.(json(collection));
    await expect(second).resolves.toEqual(collection);
  });

  test("concurrent 429 refreshes do not cross-cancel", async () => {
    const seen = new Map<string, number>();
    const fetchImpl: FetchLike = async (input) => {
      const key = new URL(String(input)).pathname;
      const count = (seen.get(key) ?? 0) + 1;
      seen.set(key, count);
      return count === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [{ name: key }] });
    };
    const client = new IntuneClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const results = await Promise.all([
      client.getApps("a.example"),
      client.getApps("b.example"),
      client.getApps("c.example"),
    ]);
    expect(results.map((entry) => entry.value[0]?.name)).toEqual([
      "/providers/Microsoft.Intune/locations/a.example/apps",
      "/providers/Microsoft.Intune/locations/b.example/apps",
      "/providers/Microsoft.Intune/locations/c.example/apps",
    ]);
    expect([...seen.values()]).toEqual([2, 2, 2]);
  });
});
