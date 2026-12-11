import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/** Fetch stub that records nothing and always answers with a fixed 200 body. */
function okFetch(): FetchLike {
  return async () => new Response("{}", { status: 200 });
}

describe("red team: SSRF and origin override", () => {
  test("hostile paths and schemes cannot redirect a request off-origin", () => {
    const client = new OrchidClient({ baseUrl: "http://superset.local/api/v1" });
    const hostilePaths = [
      "//evil.test/chart/",
      "/\\evil.test/chart/",
      "http://evil.test/chart/",
      "@evil.test/chart/",
      "/..//evil.test/chart/",
      "////evil.test",
    ];
    for (const hostile of hostilePaths) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("http://superset.local");
      expect(url.hostname).toBe("superset.local");
    }
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/chart/")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/chart/")).toThrow(
      "Unsupported protocol"
    );
  });

  test("a path parameter cannot smuggle a second authority into the URL", async () => {
    const client = new OrchidClient({ fetch: okFetch(), maxRetries: 0 });
    const error = await client.call("getChart", { path: { pk: "//evil.test/x" } }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Unsafe path parameter");
  });
});

describe("red team: path traversal", () => {
  test("dot segments, encoded slashes and control characters are refused", async () => {
    const client = new OrchidClient({ fetch: okFetch(), maxRetries: 0 });
    const hostileValues = [
      "../menu",
      "..",
      "..%2fmenu",
      "%2e%2e%2fmenu",
      "%252e%252e%252fmenu",
      "a/b",
      "a\\b",
      "chart\u0000/../menu",
    ];
    for (const hostile of hostileValues) {
      const error = await client.call("getChart", { path: { pk: hostile } }).catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect((error as Error).message).toContain("path parameter");
    }
  });

  test("MCP path schemas reject traversal before any network call", async () => {
    let calls = 0;
    const countingFetch: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    const server = createMcpServer(new OrchidClient({ fetch: countingFetch, maxRetries: 0 }));
    for (const hostile of ["../menu", "%2e%2e%2fmenu", "a/b", "x".repeat(600)]) {
      const result = await server.callTool("get_chart", { pk: hostile });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    }
    expect(calls).toBe(0);
    const safe = await server.callTool("get_chart", { pk: 7 });
    expect(safe.isError).toBeUndefined();
    expect(calls).toBe(1);
  });
});

describe("red team: prototype pollution", () => {
  test("polluting keys are stripped from JSON bodies and query strings", async () => {
    let sentBody = "";
    let sentUrl = "";
    const capturingFetch: FetchLike = async (input, init) => {
      sentUrl = String(input);
      sentBody = typeof init?.body === "string" ? init.body : "";
      return new Response(JSON.stringify({ id: 1 }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: capturingFetch, maxRetries: 0 });
    const polluted = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"slice_name":"ok"}'
    ) as Record<string, unknown>;
    await client.createChart(polluted, {
      query: JSON.parse('{"__proto__":"x","page":1}') as Record<string, string>,
    });
    const target: Record<string, unknown> = {};
    expect(target.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
    expect(sentBody).toBe('{"slice_name":"ok"}');
    const url = new URL(sentUrl);
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("constructor")).toBeNull();
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("MCP body schemas refuse prototype-polluting keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_chart");
    if (!tool) {
      throw new Error("create_chart tool missing");
    }
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"slice_name":"ok"}');
    expect(tool.inputSchema.safeParse({ body: polluted }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { slice_name: "ok" } }).success).toBe(true);
  });
});

describe("red team: header injection", () => {
  test("CRLF, control characters and invalid header names are refused", async () => {
    const crlf = new OrchidClient({
      fetch: okFetch(),
      maxRetries: 0,
      headers: { "X-Evil": "a\r\nX-Injected: 1" },
    });
    await expect(crlf.getMenu()).rejects.toThrow("Invalid CRLF sequence");

    const nul = new OrchidClient({ fetch: okFetch(), maxRetries: 0 });
    await expect(nul.getMenu({ headers: { "X-Evil": "a\u0000b" } })).rejects.toThrow(
      "Invalid control character"
    );

    const badName = new OrchidClient({ fetch: okFetch(), maxRetries: 0, headers: { "Bad Name": "x" } });
    await expect(badName.getMenu()).rejects.toThrow("Invalid header name");

    const injectedName = new OrchidClient({
      fetch: okFetch(),
      maxRetries: 0,
      headers: { "X-Evil\r\nX-Injected": "1" },
    });
    await expect(injectedName.getMenu()).rejects.toThrow("Invalid header name");
  });
});

describe("red team: payload denial of service", () => {
  test("deep nesting, oversized strings and huge objects are refused by the MCP schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_chart");
    if (!tool) {
      throw new Error("create_chart tool missing");
    }
    const deep = JSON.parse(`${'{"a":'.repeat(24)}1${"}".repeat(24)}`);
    expect(tool.inputSchema.safeParse({ body: deep }).success).toBe(false);

    const wide: Record<string, number> = {};
    for (let index = 0; index < 200; index += 1) {
      wide[`key_${index}`] = index;
    }
    expect(tool.inputSchema.safeParse({ body: wide }).success).toBe(false);

    expect(tool.inputSchema.safeParse({ body: { slice_name: "x".repeat(5000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { slice_name: "x".repeat(10) } }).success).toBe(true);
  });
});

describe("red team: credential leakage", () => {
  const SECRET = "supersecretvalue123";

  test("error messages and bodies never echo an auth token", async () => {
    const leakingFetch: FetchLike = async () =>
      new Response(
        JSON.stringify({
          message: `Bearer ${SECRET} rejected`,
          detail: `access_token=${SECRET}`,
          access_token: SECRET,
        }),
        { status: 401 }
      );
    const client = new OrchidClient({ fetch: leakingFetch, maxRetries: 0 });
    const error = await client.getMenu().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message.includes(SECRET) : false).toBe(false);
    const body = error instanceof ApiError ? JSON.stringify(error.body) : "";
    expect(body.includes(SECRET)).toBe(false);
    expect(body).toContain("[REDACTED]");
  });

  test("MCP tool error results are redacted too", async () => {
    const leakingFetch: FetchLike = async () =>
      new Response(JSON.stringify({ message: `refresh_token=${SECRET}` }), { status: 403 });
    const server = createMcpServer(new OrchidClient({ fetch: leakingFetch, maxRetries: 0 }));
    const result = await server.callTool("get_menu", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(SECRET)).toBe(false);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });
});

describe("red team: concurrent refresh race", () => {
  test("concurrent calls keep their per-call authorization headers isolated", async () => {
    const seen: string[] = [];
    const racingFetch: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      await new Promise((resolve) => setTimeout(resolve, auth.endsWith("a") ? 5 : 1));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const client = new OrchidClient({
      fetch: racingFetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer static" },
    });
    await Promise.all([
      client.getMenu({ headers: { Authorization: "Bearer token-a" } }),
      client.getMenu({ headers: { Authorization: "Bearer token-b" } }),
      client.getMenu({ headers: { Authorization: "Bearer token-c" } }),
    ]);
    expect(new Set(seen)).toEqual(new Set(["Bearer token-a", "Bearer token-b", "Bearer token-c"]));
  });

  test("a failed refresh in one call cannot leak its token into another call's error", async () => {
    const failingFetch: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      await new Promise((resolve) => setTimeout(resolve, auth.endsWith("x") ? 5 : 1));
      return new Response(JSON.stringify({ message: auth }), { status: 401 });
    };
    const client = new OrchidClient({ fetch: failingFetch, maxRetries: 0 });
    const results = await Promise.all([
      client.getMenu({ headers: { Authorization: "Bearer token-x" } }).catch((err: unknown) => err),
      client.getMenu({ headers: { Authorization: "Bearer token-y" } }).catch((err: unknown) => err),
    ]);
    const messages = results.map((result) =>
      result instanceof ApiError ? JSON.stringify(result.body) : String(result)
    );
    expect(messages[0]?.includes("token-y")).toBe(false);
    expect(messages[1]?.includes("token-x")).toBe(false);
  });
});
