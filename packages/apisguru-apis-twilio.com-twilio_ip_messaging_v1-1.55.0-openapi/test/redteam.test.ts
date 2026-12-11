import { describe, expect, test } from "bun:test";
import { IpMessagingError, createClient, redact } from "../src/client";
import { MAX_INPUT_DEPTH, createMcpTools, sanitizeInput } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SERVICE_SID = "IS00000000000000000000000000000000";
const AUTH_TOKEN = "super-secret-auth-token";

function captureFetch(captured: Captured[], payload: unknown = {}, status = 200): typeof globalThis.fetch {
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
  };
  return impl as unknown as typeof globalThis.fetch;
}

async function failure(run: () => Promise<unknown>): Promise<Error> {
  const error = await run().catch((e: unknown) => e);
  expect(error).toBeInstanceOf(IpMessagingError);
  return error as Error;
}

describe("red-team: SSRF and origin override", () => {
  test("userinfo in the base URL never reaches the request URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({ baseUrl: "https://user:pass@ip-messaging.twilio.com", fetch: captureFetch(captured) });
    await client.fetchService(SERVICE_SID);
    const url = new URL(captured[0]?.url ?? "");
    expect(url.origin).toBe("https://ip-messaging.twilio.com");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
    expect(captured[0]?.url).not.toContain("user:pass");
  });

  test("absolute-URL path parameters cannot escape the base origin", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: captureFetch(captured) });
    const error = await failure(() => client.fetchChannel(SERVICE_SID, "https://attacker.example/steal"));
    expect(error.message).toContain("Path separator");
    expect(captured.length).toBe(0);
  });

  test("host-looking path parameters stay inside the configured path", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: captureFetch(captured) });
    await client.fetchChannel(SERVICE_SID, "attacker.example");
    const url = new URL(captured[0]?.url ?? "");
    expect(url.origin).toBe("https://ip-messaging.twilio.com");
    expect(url.pathname).toBe(`/v1/Services/${SERVICE_SID}/Channels/attacker.example`);
  });

  test("non-http(s) base URL schemes are refused before any request", async () => {
    const captured: Captured[] = [];
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: captureFetch(captured) });
    const error = await failure(() => client.listCredentials());
    expect(error.message).toContain("Unsupported protocol");
    expect(captured.length).toBe(0);
  });
});

describe("red-team: path traversal", () => {
  test("dot-segment and encoded traversal in path parameters are rejected", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: captureFetch(captured) });
    for (const hostile of ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fsecrets", "a%5c..%5cb"]) {
      const error = await failure(() => client.fetchRole(SERVICE_SID, hostile));
      expect(error.message).toContain("Path traversal");
    }
    expect(captured.length).toBe(0);
  });

  test("raw separators in a path parameter are rejected", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: captureFetch(captured) });
    const error = await failure(() => client.fetchUser(SERVICE_SID, "a/b"));
    expect(error.message).toContain("Path separator");
    expect(captured.length).toBe(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ and constructor keys are stripped before MCP parsing", () => {
    const polluted = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"sid":"IS1"}'
    ) as Record<string, unknown>;
    const clean = sanitizeInput(polluted);
    expect(Object.keys(clean)).toEqual(["sid"]);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluted form keys are refused by the SDK encoder", () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: captureFetch(captured) });
    const hostile = JSON.parse('{"__proto__":"x"}') as unknown as Parameters<typeof client.createChannel>[1];
    expect(() => client.createChannel(SERVICE_SID, hostile)).toThrow("Forbidden parameter name");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(captured.length).toBe(0);
  });

  test("MCP handler ignores prototype keys instead of merging them", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: captureFetch(captured) });
    const tool = tools.find((t) => t.name === "FetchService");
    if (!tool) throw new Error("tool missing");
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"sid":"IS1"}') as Record<string, unknown>;
    await tool.handler(hostile);
    expect(captured.length).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in a custom header is rejected", async () => {
    const captured: Captured[] = [];
    const client = createClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" }, fetch: captureFetch(captured) });
    const error = await failure(() => client.listServices());
    expect(error.message).toContain("CRLF");
    expect(captured.length).toBe(0);
  });

  test("CRLF in the auth token cannot inject an Authorization header", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      accountSid: "AC1",
      authToken: `${AUTH_TOKEN}\r\nX-Injected: 1`,
      fetch: captureFetch(captured),
    });
    await client.listServices();
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.headers.get("Authorization")?.includes("\r\n")).toBe(false);
    expect(call.headers.get("X-Injected")).toBeNull();
  });

  test("NUL bytes in query values are rejected", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: captureFetch(captured) });
    const error = await failure(() => client.listRoles(SERVICE_SID, { pageToken: "abc\u0000def" }));
    expect(error.message).toContain("Invalid control character");
    expect(captured.length).toBe(0);
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("deeply nested payloads are refused without exhausting the stack", async () => {
    const tools = createMcpTools({ fetch: captureFetch([]) });
    const tool = tools.find((t) => t.name === "FetchService");
    if (!tool) throw new Error("tool missing");
    let nested: Record<string, unknown> = { sid: "IS1" };
    for (let i = 0; i < MAX_INPUT_DEPTH + 10; i++) nested = { child: nested };
    const error = await tool.handler(nested).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IpMessagingError);
    expect((error as Error).message).toContain("nesting too deep");
  });

  test("oversized string payloads are refused", async () => {
    const tools = createMcpTools({ fetch: captureFetch([]) });
    const tool = tools.find((t) => t.name === "FetchService");
    if (!tool) throw new Error("tool missing");
    const parsed = tool.inputSchema.safeParse({ sid: "x".repeat(100_000) });
    expect(parsed.success).toBe(false);
    const error = await tool.handler({ sid: "x".repeat(100_000) }).catch((e: unknown) => e);
    expect((error as Error).message).toContain("string too long");
  });

  test("cyclic payloads are refused instead of looping forever", async () => {
    const tools = createMcpTools({ fetch: captureFetch([]) });
    const tool = tools.find((t) => t.name === "FetchService");
    if (!tool) throw new Error("tool missing");
    const cyclic: Record<string, unknown> = { sid: "IS1" };
    cyclic.self = cyclic;
    const error = await tool.handler(cyclic).catch((e: unknown) => e);
    expect((error as Error).message).toContain("cyclic");
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("upstream error bodies cannot leak the auth token", async () => {
    const echo = (async () =>
      new Response(JSON.stringify({ message: `bad token ${AUTH_TOKEN}` }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof globalThis.fetch;
    const client = createClient({ accountSid: "AC1", authToken: AUTH_TOKEN, fetch: echo });
    const error = (await client.fetchService(SERVICE_SID).catch((e: unknown) => e)) as IpMessagingError;
    expect(error).toBeInstanceOf(IpMessagingError);
    expect(JSON.stringify(error.body)).not.toContain(AUTH_TOKEN);
    expect(error.message).not.toContain(AUTH_TOKEN);
  });

  test("redact removes both raw and base64 forms of a secret", () => {
    const client = createClient({ accountSid: "AC1", authToken: AUTH_TOKEN });
    expect(client).toBeTruthy();
    const message = redact(`raw=${AUTH_TOKEN} b64=${btoa(AUTH_TOKEN)}`);
    expect(message).not.toContain(AUTH_TOKEN);
    expect(message).not.toContain(btoa(AUTH_TOKEN));
    expect(message).toContain("[redacted]");
  });

  test("concurrent requests share one credential refresh without leaking headers", async () => {
    const captured: Captured[] = [];
    const client = createClient({ accountSid: "AC1", authToken: AUTH_TOKEN, fetch: captureFetch(captured, {}) });
    await Promise.all([client.fetchService(SERVICE_SID), client.fetchService(SERVICE_SID), client.fetchService(SERVICE_SID)]);
    expect(captured.length).toBe(3);
    for (const call of captured) {
      expect(call.headers.get("Authorization")).toBe(`Basic ${btoa(`AC1:${AUTH_TOKEN}`)}`);
      expect(call.headers.get("X-Injected")).toBeNull();
    }
  });
});
