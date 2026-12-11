import { describe, expect, test } from "bun:test";
import { AirflowClient, AirflowApiError, TokenManager, buildUrl } from "../src/client";
import { findUnsafeJson } from "../src/security";
import { MCP_TOOLS_BY_NAME, callMcpTool, redactSecrets } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records calls and replays scripted responses. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "http://airflow.local/api/v1";
const SECRET = "rt-secret-token-value";

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { token?: string } = {}): AirflowClient {
  return new AirflowClient({
    baseUrl: BASE,
    token: extra.token ?? SECRET,
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
  });
}

function deepJson(depth: number): string {
  return `${"[".repeat(depth)}0${"]".repeat(depth)}`;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute URLs, scheme-relative hosts and file schemes in path params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const attacks = [
      "http://169.254.169.254/latest/meta-data",
      "//evil.example.com/admin",
      "file:///etc/passwd",
      "javascript:alert(1)",
    ];
    for (const attack of attacks) {
      await expect(client.getDag(attack)).rejects.toThrow("must not contain a URL or host override");
    }
    expect(calls).toHaveLength(0);
  });

  test("refuses a base URL that carries credentials or a non-http protocol", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const withCreds = new AirflowClient({ baseUrl: "http://user:pw@airflow.local/api/v1", fetch, maxRetries: 0 });
    await expect(withCreds.getVersion()).rejects.toThrow("credentials");
    const withFile = new AirflowClient({ baseUrl: "file:///etc", fetch, maxRetries: 0 });
    await expect(withFile.getVersion()).rejects.toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("blocks .., %2e%2e and encoded slash traversal in every encoding", () => {
    const attacks = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "%252e%252e/admin", "a\\..\\b"];
    for (const attack of attacks) {
      expect(() => buildUrl(BASE, "/dags/{dag_id}", { dag_id: attack })).toThrow("traversal");
    }
    expect(() => buildUrl(BASE, "/dags/{dag_id}", { dag_id: "example_dag" })).not.toThrow();
  });

  test("keeps an encoded slash inside one path segment instead of escaping it", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.getDag("a/b");
    expect(calls[0]?.url).toBe(`${BASE}/dags/a%2Fb`);
    expect(new URL(String(calls[0]?.url)).pathname).toBe("/api/v1/dags/a%2Fb");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}');
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    await expect(client.callOperation("post_pool", { body: protoPayload })).rejects.toThrow("prototype pollution");
    await expect(client.callOperation("post_pool", { body: ctorPayload })).rejects.toThrow("prototype pollution");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects __proto__ as a query parameter key", () => {
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => buildUrl(BASE, "/dags", undefined, query)).toThrow("prototype pollution");
    expect(() => buildUrl(BASE, "/dags", undefined, { limit: 1 })).not.toThrow();
  });

  test("flags pollution keys nested deep inside arrays and objects", () => {
    const nested = JSON.parse('{"items":[{"ok":1},{"constructor":{"prototype":{"x":1}}}]}');
    expect(findUnsafeJson(nested)).toContain("prototype pollution");
    expect(findUnsafeJson({ items: [{ ok: 1 }] })).toBeUndefined();
  });
});

describe("redteam: header injection and token leakage", () => {
  test("refuses CRLF in custom headers and in the bearer token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(
      client.callOperation("get_health", { headers: { "X-Trace": "ok\r\nX-Injected: 1" } })
    ).rejects.toThrow("control characters");
    const injected = makeClient(fetch, { token: "abc\r\nX-Injected: 1" });
    await expect(injected.callOperation("get_health")).rejects.toThrow("control characters");
    expect(calls.some((call) => call.headers.has("X-Injected"))).toBe(false);
  });

  test("refuses invalid header names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.callOperation("get_health", { headers: { "Bad Header": "x" } })).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });

  test("never puts the bearer token into error messages", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { title: "unauthorized" }));
    const client = makeClient(fetch);
    const err: unknown = await client.callOperation("get_variables").catch((e: unknown) => e);
    expect(err instanceof AirflowApiError).toBe(true);
    const message = (err as AirflowApiError).message;
    expect(message).toContain("HTTP 401");
    expect(message).not.toContain(SECRET);
    expect(redactSecrets(`Authorization: Bearer ${SECRET}`)).not.toContain(SECRET);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested JSON bodies without overflowing the stack", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const hostile = JSON.parse(deepJson(400));
    await expect(client.callOperation("post_pool", { body: hostile })).rejects.toThrow("maximum nesting depth");
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized path params in linear time", () => {
    const started = Date.now();
    expect(() => buildUrl(BASE, "/dags/{dag_id}", { dag_id: "a/".repeat(50_000) })).toThrow("exceeds");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("MCP schema refuses oversized arrays, bad path values and deep bodies", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_dags");
    const dagTool = MCP_TOOLS_BY_NAME.get("get_dag");
    const poolTool = MCP_TOOLS_BY_NAME.get("post_pool");
    expect(tool?.inputSchema.safeParse({ tags: Array.from({ length: 500 }, () => "t") }).success).toBe(false);
    expect(dagTool?.inputSchema.safeParse({ dag_id: "../../etc/passwd" }).success).toBe(false);
    expect(dagTool?.inputSchema.safeParse({ dag_id: "example" }).success).toBe(true);
    expect(poolTool?.inputSchema.safeParse({ body: JSON.parse(deepJson(400)) }).success).toBe(false);
    expect(poolTool?.inputSchema.safeParse({ body: '{"__proto__":{"x":1}}' }).success).toBe(false);
    expect(poolTool?.inputSchema.safeParse({ body: { name: "team_pool" } }).success).toBe(true);
  });
});

describe("redteam: OAuth refresh race", () => {
  test("collapses a burst of concurrent refreshes into a single provider call", async () => {
    let issued = 0;
    const manager = new TokenManager(async () => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => manager.get()));
    expect(new Set(tokens).size).toBe(1);
    expect(issued).toBe(1);
    expect(manager.refreshCount).toBe(1);
  });

  test("a 401 invalidates the cached token so the retry uses exactly one fresh token", async () => {
    let issued = 0;
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(401, { title: "expired" }) : jsonResponse(200, { version: "2.5.3" })
    );
    const client = new AirflowClient({
      baseUrl: BASE,
      getToken: async () => {
        issued += 1;
        return `fresh-${issued}`;
      },
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const result = await client.getVersion();
    expect(result).toEqual({ version: "2.5.3" });
    expect(issued).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-2");
  });

  test("MCP handler rejects hostile arguments before any network call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("get_dag", { dag_id: "http://169.254.169.254/" }, client)).rejects.toThrow(
      "Invalid arguments for MCP tool"
    );
    expect(calls).toHaveLength(0);
  });
});
