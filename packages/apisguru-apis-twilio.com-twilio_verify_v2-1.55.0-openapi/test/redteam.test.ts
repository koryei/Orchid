import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SERVICE_SID = "VAaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const ACCOUNT_SID = "ACbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const AUTH_TOKEN = "c0ffee-token-value";

interface Recorded {
  url: URL;
  headers: Headers;
}

function recordingFetch(
  respond: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, headers: new Headers(init?.headers) });
    return respond(url, init, calls.length);
  };
  return { fetch: impl, calls };
}

function ok(): Response {
  return new Response(JSON.stringify({ sid: SERVICE_SID }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red-team: SSRF and origin override", () => {
  test("refuses non-HTTP base URLs and keeps every request on the configured origin", async () => {
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/v2/Services")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v2/Services")).toThrow(
      "Unsupported protocol"
    );

    const { fetch, calls } = recordingFetch(() => ok());
    const client = new OrchidClient({ fetch });
    await client.fetchEntity({ ServiceSid: SERVICE_SID, Identity: "@evil.test" });
    expect(calls[0]?.url.origin).toBe("https://verify.twilio.com");
    expect(calls[0]?.url.pathname).toContain("%40evil.test");
    expect(calls[0]?.url.host).toBe("verify.twilio.com");
  });

  test("refuses a host-override attempt smuggled through a path parameter", async () => {
    const client = createClient({ fetch: recordingFetch(() => ok()).fetch });
    expect(() => client.fetchEntity({ ServiceSid: SERVICE_SID, Identity: "//evil.test/v2" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.fetchSafelist({ PhoneNumber: "15551234567@evil.test" })
    ).not.toThrow();
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments, encoded dot segments and encoded slashes", () => {
    const client = createClient({ fetch: recordingFetch(() => ok()).fetch });
    const attacks = ["../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fsecret", "..\\windows", "a%5c..%5cb"];
    for (const attack of attacks) {
      expect(() => client.fetchEntity({ ServiceSid: SERVICE_SID, Identity: attack })).toThrow(
        /Unsafe path parameter/
      );
    }
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in request parameters", () => {
    const client = createClient({ fetch: recordingFetch(() => ok()).fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as Record<string, string>;
    expect(() => client.listService(polluted)).toThrow("Unsafe object key");

    const nested = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown as Record<
      string,
      string
    >;
    expect(() => client.listService(nested)).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects pollution keys nested inside form arrays", async () => {
    const client = createClient({ fetch: recordingFetch(() => ok()).fetch });
    const item = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;
    await expect(
      client.createChallenge({
        ServiceSid: SERVICE_SID,
        Identity: "entity-1",
        FactorSid: "YFaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "Details.Fields": [item],
      })
    ).rejects.toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("refuses CRLF in custom header values, header names and credentials", async () => {
    const value = new OrchidClient({
      fetch: recordingFetch(() => ok()).fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
    });
    await expect(value.listService()).rejects.toThrow("Invalid CRLF sequence");

    const name = new OrchidClient({
      fetch: recordingFetch(() => ok()).fetch,
      headers: { "X-Trace\r\nX-Evil": "1" },
    });
    await expect(name.listService()).rejects.toThrow("Invalid header name");

    const auth = new OrchidClient({
      fetch: recordingFetch(() => ok()).fetch,
      accountSid: ACCOUNT_SID,
      authToken: "tok\r\nX-Evil: 1",
    });
    await expect(auth.listService()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("refuses CRLF inside form values", async () => {
    const client = createClient({ fetch: recordingFetch(() => ok()).fetch });
    await expect(
      client.createVerification({
        ServiceSid: SERVICE_SID,
        To: "+15551234567\r\nX-Evil: 1",
        Channel: "sms",
      })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red-team: token leakage and concurrent auth races", () => {
  test("error messages never contain the auth token", async () => {
    const leaking: FetchLike = () => {
      throw new Error(`socket hang up while sending ${AUTH_TOKEN}`);
    };
    const client = new OrchidClient({ fetch: leaking, accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, maxRetries: 0 });
    const error = await client.listService().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(AUTH_TOKEN);
    expect(message).toContain("[redacted]");

    const encoded: FetchLike = () => {
      throw new Error(`Authorization: Basic ${btoa(`${ACCOUNT_SID}:${AUTH_TOKEN}`)}`);
    };
    const client2 = new OrchidClient({ fetch: encoded, accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, maxRetries: 0 });
    const error2 = await client2.listService().catch((err: unknown) => err);
    const message2 = error2 instanceof Error ? error2.message : String(error2);
    expect(message2).not.toContain(btoa(`${ACCOUNT_SID}:${AUTH_TOKEN}`));
    expect(message2).not.toContain(AUTH_TOKEN);
  });

  test("concurrent calls share one immutable credential and never mix it", async () => {
    const seen = new Set<string>();
    let inFlight = 0;
    let maxInFlight = 0;
    const impl: FetchLike = async (input, init) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      seen.add(new Headers(init?.headers).get("Authorization") ?? "");
      inFlight -= 1;
      const url = new URL(String(input));
      return new Response(JSON.stringify({ path: url.pathname }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: impl, accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN });
    const results = await Promise.all([
      client.fetchService({ Sid: SERVICE_SID }),
      client.listService(),
      client.listEntity({ ServiceSid: SERVICE_SID }),
      client.fetchEntity({ ServiceSid: SERVICE_SID, Identity: "entity-1" }),
    ]);
    expect(seen.size).toBe(1);
    expect(seen.has(`Basic ${btoa(`${ACCOUNT_SID}:${AUTH_TOKEN}`)}`)).toBe(true);
    expect(maxInFlight).toBeGreaterThan(1);
    expect(results[0]).toEqual({ path: `/v2/Services/${SERVICE_SID}` });
    expect(results[3]).toEqual({ path: `/v2/Services/${SERVICE_SID}/Entities/entity-1` });
  });
});

describe("red-team: MCP schema denial of service", () => {
  const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch(() => ok()).fetch }));

  function toolNamed(name: string) {
    const found = tools.find((entry) => entry.name === name);
    if (!found) {
      throw new Error(`missing tool ${name}`);
    }
    return found;
  }

  test("refuses oversized, deeply nested and control-character payloads quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => ok()).fetch }));
    const started = Date.now();
    const oversized = await server.callTool("create_entity", {
      ServiceSid: SERVICE_SID,
      Identity: "x".repeat(100_000),
    });
    const nested = await server.callTool("create_entity", JSON.parse(`${"[".repeat(400)}${"]".repeat(400)}`));
    const wide = await server.callTool("create_entity", {
      ServiceSid: SERVICE_SID,
      Identity: "entity-1",
      extra: Array.from({ length: 50_000 }, (_value, index) => index),
    });
    const control = await server.callTool("create_entity", {
      ServiceSid: SERVICE_SID,
      Identity: "entity\r\nX-Evil: 1",
    });
    expect(Date.now() - started).toBeLessThan(2_000);
    for (const result of [oversized, nested, wide, control]) {
      expect(result.isError).toBe(true);
    }
    expect(oversized.content[0]?.text).toContain("budget");
  });

  test("rejects polluted MCP inputs without touching Object.prototype", async () => {
    const payload = JSON.parse(
      `{"ServiceSid":"${SERVICE_SID}","Identity":"entity-1","__proto__":{"polluted":true}}`
    ) as unknown;
    const result = await toolNamed("create_entity").handler(payload);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("regex-constrained schemas stay linear on adversarial input", () => {
    const schema = toolNamed("fetch_service").inputSchema;
    const started = Date.now();
    const result = schema.safeParse({ Sid: `${"A".repeat(4_000)}!` });
    expect(Date.now() - started).toBeLessThan(500);
    expect(result.success).toBe(false);
  });
});
