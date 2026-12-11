import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SupersimClient,
  assertSafeKey,
  createClient,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { MAX_INPUT_DEPTH, MCP_TOOLS, createMcpServer, inspectPayload } from "../src/mcp";

const SID = "HS00000000000000000000000000000001";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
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

describe("redteam: SSRF and origin override", () => {
  test("keeps every request on the configured origin and blocks host smuggling", () => {
    const client = new SupersimClient();
    expect(() => client.buildUrl("//evil.example/v1/Sims")).toThrow("Path traversal blocked");
    const resolved = client.buildUrl("/v1/Sims/{Sid}", { Sid: SID });
    expect(resolved.origin).toBe("https://supersim.twilio.com");
    expect(resolved.host).toBe("supersim.twilio.com");
    expect(() => new SupersimClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v1/Sims")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new SupersimClient({ baseUrl: "https://user:pw@supersim.twilio.com" }).buildUrl("/v1/Sims")
    ).toThrow("Credentials in base URL are not allowed");
  });

  test("never fetches a caller-supplied host even when a path parameter looks like a URL", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sims: [] }));
    const client = createClient({ fetch });
    await client.listSim();
    expect(new URL(calls[0]?.url ?? "").host).toBe("supersim.twilio.com");
    expect(() => client.buildUrl("/v1/Sims/{Sid}", { Sid: "http://169.254.169.254/" })).toThrow(
      "Invalid path parameter Sid"
    );
    expect(calls).toHaveLength(1);
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and backslash traversal segments", () => {
    const client = new SupersimClient();
    const hostileValues = ["../admin", "..%2fadmin", "%2e%2e/admin", "a\\b", "a/b", "%00", "x\u0000y"];
    for (const hostile of hostileValues) {
      expect(() => client.buildUrl("/v1/Sims/{Sid}", { Sid: hostile })).toThrow(
        "Invalid path parameter Sid"
      );
    }
  });

  test("encodes benign characters instead of letting them change the path", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sid: SID }));
    const client = new SupersimClient({ fetch });
    await client.fetchSim("HS1 has space");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Sims/HS1%20has%20space");
    expect(url.pathname.startsWith("/v1/Sims/")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("blocks __proto__ / constructor / prototype keys in query and form input", () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Prototype pollution blocked");
    expect(() => assertSafeKey("constructor")).toThrow("Prototype pollution blocked");
    expect(() => assertSafeKey("prototype")).toThrow("Prototype pollution blocked");
    expect(() => assertSafeKey("Sid")).not.toThrow();
    const client = new SupersimClient();
    const hostileQuery = JSON.parse('{"__proto__": "polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/v1/Sims", {}, hostileQuery)).toThrow("Prototype pollution blocked");
  });

  test("rejects pollution keys in form bodies and leaves Object.prototype intact", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sid: SID }));
    const client = new SupersimClient({ fetch });
    const hostile = JSON.parse(
      '{"Iccid": "1", "RegistrationCode": "2", "__proto__": {"polluted": true}}'
    );
    await expect(client.createSim(hostile)).rejects.toThrow("Prototype pollution blocked");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    await client.createSim({ Iccid: "1", RegistrationCode: "2" });
    expect(calls[0]?.body).toBe("Iccid=1&RegistrationCode=2");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in auth credentials and custom headers", async () => {
    const { fetch } = recordingFetch(() => json({ sims: [] }));
    const badAuth = new SupersimClient({
      fetch,
      accountSid: "AC123",
      authToken: "secret\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(badAuth.listSim()).rejects.toThrow("Invalid CRLF sequence");
    const badHeader = new SupersimClient({
      fetch,
      headers: { "X-Trace": "ok\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(badHeader.listSim()).rejects.toThrow("Invalid CRLF sequence");
    const badName = new SupersimClient({
      fetch,
      headers: { "X Bad: Name": "value" },
      maxRetries: 0,
    });
    await expect(badName.listSim()).rejects.toThrow("Invalid header name");
  });

  test("legitimate headers survive sanitisation", async () => {
    const { fetch, calls } = recordingFetch(() => json({ sims: [] }));
    const client = new SupersimClient({
      fetch,
      accountSid: "AC123",
      authToken: "secret",
      headers: { "X-Trace": "abc-123" },
    });
    await client.listSim();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc-123");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });
});

describe("redteam: ReDoS and oversized MCP payloads", () => {
  test("rejects deeply nested payloads before Zod validation", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_INPUT_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    expect(() => inspectPayload(deep)).toThrow("nesting too deep");
    expect(() => inspectPayload({ PageSize: 1 })).not.toThrow();
  });

  test("rejects oversized strings, node floods and unsafe keys via MCP tools", async () => {
    const server = createMcpServer(new SupersimClient({ fetch: recordingFetch(() => json({})).fetch }));
    const huge = await server.callTool("list_sim", { Iccid: "9".repeat(50_000) });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("string too long");
    const flooding = await server.callTool("list_network_access_profile", {
      Pages: Array.from({ length: 2_000 }, () => ({ a: { b: { c: 1 } } })),
    });
    expect(flooding.isError).toBe(true);
    expect(flooding.content[0]?.text).toContain("too many values");
    const polluted = await server.callTool("list_sim", JSON.parse('{"__proto__": {"x": 1}}'));
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("unsafe key");
  });

  test("bounds pathological input against every tool schema in linear time", () => {
    const startedAt = Date.now();
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ Iccid: "a".repeat(10_000) }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ Pag: 1 }).success).toBe(false);
    }
    expect(Date.now() - startedAt).toBeLessThan(2_000);
  });

  test("rejects control characters in MCP string fields", async () => {
    const server = createMcpServer(new SupersimClient({ fetch: recordingFetch(() => json({})).fetch }));
    const result = await server.callTool("fetch_sim", { Sid: "HS1\r\nX-Injected: 1" });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts secrets from error messages and nested response bodies", async () => {
    const secret = "super-secret-token";
    const { fetch } = recordingFetch(() =>
      json({ message: `bad credentials for ${secret}`, detail: { token: secret } }, 401)
    );
    const client = new SupersimClient({
      fetch,
      accountSid: "AC123",
      authToken: secret,
      maxRetries: 0,
    });
    const error = await client.listSim().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
      expect(JSON.stringify(error.body).includes(secret)).toBe(false);
      expect(JSON.stringify(error.body)).toContain("[REDACTED]");
    }
    expect(redactSecrets(`token=${secret}`, [secret])).toBe("token=[REDACTED]");
  });

  test("coalesces concurrent refreshes into a single provider call", async () => {
    let refreshes = 0;
    const client = new SupersimClient({
      fetch: recordingFetch(() => json({ sims: [] })).fetch,
      authProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { accountSid: "AC1", authToken: `token-${refreshes}` };
      },
    });
    await Promise.all([client.listSim(), client.listSim(), client.listSim(), client.listSim()]);
    expect(refreshes).toBe(1);
  });

  test("invalidates cached credentials after a 401 and refreshes exactly once more", async () => {
    let refreshes = 0;
    const { fetch, calls } = recordingFetch((_url, _init, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ sims: [] })
    );
    const client = new SupersimClient({
      fetch,
      maxRetries: 0,
      authProvider: async () => {
        refreshes += 1;
        return { accountSid: "AC1", authToken: `token-${refreshes}` };
      },
    });
    await client.listSim().catch(() => undefined);
    await client.listSim();
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC1:token-2")}`);
  });
});
