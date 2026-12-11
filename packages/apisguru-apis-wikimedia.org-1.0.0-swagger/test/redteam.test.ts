import { describe, expect, test } from "bun:test";
import { OrchidClient, TokenSource, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
}

/** Recording transport that answers 200 with a tiny JSON body. */
function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), headers: new Headers(init?.headers) });
    return new Response('{"ok":true}', { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function findTool(tools: readonly McpTool[], name: string): McpTool {
  const found = tools.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`tool ${name} missing`);
  }
  return found;
}

const DEVICES = {
  project: "en.wikipedia",
  accessSite: "all-sites",
  granularity: "daily",
  start: "20200101",
  end: "20200102",
};

describe("SSRF and origin override", () => {
  test("a base URL with embedded credentials cannot retarget the origin", async () => {
    const server = recorder();
    const client = new OrchidClient({ fetch: server.fetch, baseUrl: "https://wikimedia.org@evil.example/api" });
    expect(() => client.buildUrl("/feed/availability")).toThrow("must not embed credentials");
    await expect(client.getFeedAvailability()).rejects.toThrow("must not embed credentials");
    expect(server.calls).toHaveLength(0);
  });

  test("a backslash-smuggled base URL is refused", () => {
    const client = new OrchidClient({ baseUrl: "https://wikimedia.org\\@evil.example" });
    expect(() => client.buildUrl("/feed/availability")).toThrow("Invalid character in base URL");
  });

  test("absolute-looking paths stay pinned to the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://wikimedia.org/api/rest_v1" });
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe("https://wikimedia.org");
    expect(url.host).toBe("wikimedia.org");
  });
});

describe("path traversal", () => {
  test("encoded traversal sequences stay single-encoded inside one segment", async () => {
    const server = recorder();
    const client = new OrchidClient({ fetch: server.fetch });
    await client.getMathFormula({ hash: "%2e%2e%2f%2e%2e%2fetc%2fpasswd" });
    const url = new URL(server.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://wikimedia.org");
    expect(url.pathname).toBe("/api/rest_v1/media/math/formula/%252e%252e%252f%252e%252e%252fetc%252fpasswd");
    expect(url.pathname.split("/")).not.toContain("..");
  });

  test("control characters in a path parameter are refused before any request", async () => {
    const server = recorder();
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.getMathFormula({ hash: "abc\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid control character in path parameter"
    );
    await expect(client.getMathFormula({ hash: "abc\u0000def" })).rejects.toThrow(
      "Invalid control character in path parameter"
    );
    expect(server.calls).toHaveLength(0);
  });

  test("an oversized path parameter is refused", async () => {
    const server = recorder();
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.getMathFormula({ hash: "a".repeat(4096) })).rejects.toThrow("exceeds the maximum length");
    expect(server.calls).toHaveLength(0);
  });
});

describe("prototype pollution", () => {
  test("a __proto__ key in tool input is refused and Object.prototype stays clean", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recorder().fetch }));
    const payload: unknown = JSON.parse(
      '{"project":"en.wikipedia","accessSite":"all-sites","granularity":"daily","start":"20200101","end":"20200102","__proto__":{"polluted":true}}'
    );
    const result = await findTool(tools, "get_unique_devices").handler(payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden prototype key: __proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a nested constructor.prototype payload is refused", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recorder().fetch }));
    const payload: unknown = JSON.parse(
      '{"project":"en.wikipedia","accessSite":"all-sites","granularity":"daily","start":"20200101","end":"20200102","meta":{"constructor":{"prototype":{"polluted":1}}}}'
    );
    const result = await findTool(tools, "get_unique_devices").handler(payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden prototype key: constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("header injection", () => {
  test("a CRLF-bearing bearer token never reaches the wire", async () => {
    const server = recorder();
    const tokenSource = new TokenSource({ refresh: async () => ({ token: "abc\r\nX-Injected: 1" }) });
    const client = new OrchidClient({ fetch: server.fetch, tokenSource, maxRetries: 0 });
    await expect(client.getFeedAvailability()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(server.calls).toHaveLength(0);
  });

  test("a control character in a custom header is refused", async () => {
    const server = recorder();
    const client = new OrchidClient({ fetch: server.fetch, headers: { "X-Trace": "a\u0000b" }, maxRetries: 0 });
    await expect(client.getFeedAvailability()).rejects.toThrow("Invalid control character in header value");
    expect(server.calls).toHaveLength(0);
  });
});

describe("denial of service bounds", () => {
  test("deeply nested tool input is refused instead of overflowing the stack", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recorder().fetch }));
    let deep: unknown = DEVICES;
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const result = await findTool(tools, "get_unique_devices").handler(deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum nesting depth");
  });

  test("an oversized string is rejected by the bounded Zod schema in bounded time", async () => {
    const server = recorder();
    const tools = createMcpTools(new OrchidClient({ fetch: server.fetch }));
    const started = performance.now();
    const result = await findTool(tools, "get_unique_devices").handler({ ...DEVICES, project: "a".repeat(5000) });
    expect(performance.now() - started).toBeLessThan(500);
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("a payload with too many nodes exceeds the node budget", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recorder().fetch }));
    const payload: unknown = { ...DEVICES, extra: Array.from({ length: 10001 }, () => 1) };
    const result = await findTool(tools, "get_unique_devices").handler(payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum node count");
  });
});

describe("token secrecy and refresh races", () => {
  test("a transport error echoing the bearer token is redacted", async () => {
    const secret = "s3cr3t-bearer-value";
    const tokenSource = new TokenSource({ refresh: async () => ({ token: secret }) });
    const fetchImpl: FetchLike = () => Promise.reject(new Error(`upstream refused Bearer ${secret}`));
    const client = new OrchidClient({ fetch: fetchImpl, tokenSource, maxRetries: 0 });
    const error = await client.getFeedAvailability().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[redacted]");
  });

  test("a failed refresh does not leak the stale token", async () => {
    const secret = "leaky-secret-token";
    let minted = 0;
    const source = new TokenSource({
      refresh: async () => {
        minted += 1;
        if (minted === 1) {
          return { token: secret, expiresInMs: 0 };
        }
        throw new Error(`refresh failed for ${secret}`);
      },
    });
    expect(await source.getToken()).toBe(secret);
    const error = await source.getToken().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[redacted]");
  });

  test("concurrent refresh callers share exactly one round-trip", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { token: `race-${refreshes}` };
      },
    });
    const results = await Promise.all([source.refreshToken(""), source.refreshToken(""), source.getToken()]);
    expect(new Set(results).size).toBe(1);
    expect(refreshes).toBe(1);
    expect(source.refreshCount).toBe(1);
  });
});
