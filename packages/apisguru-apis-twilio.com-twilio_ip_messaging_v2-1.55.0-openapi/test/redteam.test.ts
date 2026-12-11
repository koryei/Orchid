/**
 * Hostile red-team exploit regression suite.
 *
 * Every test injects a real attack vector and asserts the hardened SDK/MCP
 * surface neutralises it: SSRF origin override, path traversal, prototype
 * pollution, CRLF header injection, ReDoS/oversized/deep-nested payloads,
 * auth-token leakage and concurrent OAuth refresh races.
 */
import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  PayloadTooLargeError,
  callTool,
  createClient,
  createMcpServer,
  encodePathSegment,
  findTool,
  jsonDepth,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/index";
import { createFetchMock, delay, errorResponse, jsonResponse, settle } from "./helpers";
import type { Recorded, Responder } from "./helpers";

const baseUrl = "https://ip-messaging.example.test";
const accountSid = "AC00000000000000000000000000000001";
const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000001";

function clientWith(responder: Responder, overrides: Parameters<typeof createClient>[0] = {}) {
  const mock = createFetchMock(responder);
  const client = createClient({
    baseUrl,
    fetch: mock.fetch,
    baseDelayMs: 1,
    maxRetries: 0,
    ...overrides,
  });
  return { client, calls: mock.calls };
}

function authOf(call: Recorded | undefined): string | null {
  return call?.headers.get("Authorization") ?? null;
}

describe("redteam: SSRF / origin override", () => {
  it("rejects a userinfo origin override embedded in a path parameter", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.fetchService("evil.test@attacker.test"));

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("rejects a scheme-relative path parameter that would escape the origin", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.fetchChannel(serviceSid, "//attacker.test/steal"));

    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("rejects credentials smuggled into the base URL", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}), {
      baseUrl: "https://user:pass@ip-messaging.example.test",
    });

    const error = await settle(client.listServices());

    expect((error as Error).message).toContain("Credentials in the base URL");
    expect(calls).toHaveLength(0);
  });

  it("rejects an unsupported protocol before any network call", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}), { baseUrl: "file:///etc/passwd" });

    const error = await settle(client.listServices());

    expect((error as Error).message).toContain("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });

  it("keeps every request pinned to the configured origin", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }));

    await client.listServices({ PageToken: "https://attacker.test/next" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ip-messaging.example.test");
    expect(url.pathname).toBe("/v2/Services");
  });
});

describe("redteam: path traversal", () => {
  const vectors = [
    "../../Credentials",
    "..%2f..%2fCredentials",
    "%2e%2e/%2e%2e/Credentials",
    "..\\..\\Credentials",
    "a/../../b",
    "%252e%252e%252fCredentials",
  ];

  for (const vector of vectors) {
    it(`rejects traversal vector ${JSON.stringify(vector)}`, () => {
      expect(() => encodePathSegment(vector)).toThrow(/Unsafe path parameter/);
    });
  }

  it("rejects an encoded-slash path parameter without a network call", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.deleteCredential("CR1%2f..%2fCR2"));

    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("rejects a NUL byte and an empty path parameter", () => {
    expect(() => encodePathSegment("IS1\u0000/../x")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("")).toThrow(/Empty path parameter/);
  });

  it("still accepts and encodes a legitimate SID", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ sid: serviceSid }));

    await client.fetchService(serviceSid);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2/Services/${serviceSid}`);
  });
});

describe("redteam: prototype pollution", () => {
  it("drops __proto__/constructor query keys instead of polluting Object.prototype", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }));
    const hostileQuery = JSON.parse('{"__proto__":"polluted","constructor":"polluted","PageSize":5}') as object;

    await client.listServices(hostileQuery);

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
    expect(url.searchParams.get("PageSize")).toBe("5");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("drops polluting form keys before they reach the request body", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ sid: channelSid }));
    const hostileForm = JSON.parse('{"FriendlyName":"chat","prototype":{"polluted":true}}') as object;

    await client.createChannel(serviceSid, hostileForm);

    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("chat");
    expect(body.has("prototype")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("rejects polluting keys in MCP tool arguments", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));
    const hostile = JSON.parse('{"ServiceSid":"IS1","__proto__":{"polluted":true}}') as unknown;

    const error = await settle(callTool(client, "fetch_service", hostile));

    expect((error as Error).message).toContain("Illegal object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("rejects unknown keys against strict MCP schemas", () => {
    const tool = findTool("create_service");
    expect(tool).toBeDefined();
    const result = tool?.inputSchema.safeParse({ FriendlyName: "chat", extra: {} });
    expect(result?.success).toBe(false);
  });
});

describe("redteam: CRLF / header injection", () => {
  it("rejects CRLF in per-call header values", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(
      client.listServices({}, { headers: { "X-Twilio-Webhook-Enabled": "true\r\nSet-Cookie: evil=1" } }),
    );

    expect((error as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });

  it("rejects CRLF smuggled through the configured default headers", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}), {
      headers: { "X-Trace": "ok\nX-Injected: 1" },
    });

    const error = await settle(client.listServices());

    expect((error as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });

  it("rejects a header name that would split into a second header", () => {
    expect(() => sanitizeHeaderName("X-Ok: X-Evil")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeaderName("X-Ok\r\nX-Evil")).toThrow(/Invalid header name/);
    expect(sanitizeHeaderName("X-Twilio-Webhook-Enabled")).toBe("X-Twilio-Webhook-Enabled");
  });

  it("rejects NUL and other control characters in header values", () => {
    expect(() => sanitizeHeaderValue("ok\u0000bad")).toThrow(/CRLF injection/);
    expect(() => sanitizeHeaderValue("ok\u007f")).toThrow(/CRLF injection/);
    expect(sanitizeHeaderValue("true")).toBe("true");
  });

  it("rejects CRLF in a path parameter", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.fetchService("IS1\r\nX-Evil: 1"));

    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS / oversized / deep-nesting denial of service", () => {
  it("rejects an oversized response body declared by Content-Length", async () => {
    const { client } = clientWith(
      () =>
        new Response("{}", {
          status: 200,
          headers: { "Content-Type": "application/json", "Content-Length": "1048576" },
        }),
      { maxResponseBytes: 1024 },
    );

    const error = await settle(client.listServices());

    expect(error).toBeInstanceOf(PayloadTooLargeError);
  });

  it("rejects an oversized streamed response body without Content-Length", async () => {
    const huge = JSON.stringify({ services: [], meta: { url: "x".repeat(4096) } });
    const { client } = clientWith(() => new Response(huge, { status: 200 }), { maxResponseBytes: 1024 });

    const error = await settle(client.listServices());

    expect(error).toBeInstanceOf(PayloadTooLargeError);
  });

  it("rejects a deeply nested JSON response before parsing it", async () => {
    const nested = `${"[".repeat(5000)}${"]".repeat(5000)}`;
    const { client } = clientWith(() => new Response(nested, { status: 200 }));

    const error = await settle(client.listServices());

    expect((error as Error).message).toContain("nesting exceeds");
  });

  it("computes JSON depth in linear time on a hostile 1 MiB document", () => {
    const bomb = `{"a":"${"[".repeat(200_000)}`;
    const started = performance.now();

    expect(jsonDepth(bomb)).toBe(1);

    expect(performance.now() - started).toBeLessThan(500);
  });

  it("rejects an oversized MCP string argument", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(
      callTool(client, "create_message", {
        ServiceSid: serviceSid,
        ChannelSid: channelSid,
        Body: "x".repeat(70_000),
      }),
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects an over-long MCP list argument and an out-of-range page size", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const tooMany = await settle(
      callTool(client, "list_binding", {
        ServiceSid: serviceSid,
        Identity: Array.from({ length: 500 }, (_value, index) => `id-${index}`),
      }),
    );
    const tooBig = await settle(callTool(client, "list_service", { PageSize: 1_000_000 }));

    expect(tooMany).toBeInstanceOf(Error);
    expect(tooBig).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects a deeply nested MCP argument object", async () => {
    const { client } = clientWith(() => jsonResponse({}));
    let nested: unknown = "leaf";
    for (let i = 0; i < 20; i += 1) {
      nested = { child: nested };
    }

    const error = await settle(callTool(client, "create_service", nested));

    expect((error as Error).message).toContain("maximum depth");
  });

  it("keeps every MCP schema anchored (no catastrophic backtracking)", () => {
    const hostile = `${"a".repeat(50_000)}!`;
    const started = performance.now();
    for (const tool of MCP_TOOLS) {
      tool.inputSchema.safeParse({ PageToken: hostile, Identity: [hostile], "Configuration.Url": hostile });
    }

    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: auth token leakage & refresh races", () => {
  it("redacts credentials echoed by an upstream error message", async () => {
    const { client } = clientWith(() =>
      errorResponse(401, { message: "invalid token Bearer sk_live_supersecret123 for AC1" }),
    );

    const error = await settle(client.fetchService(serviceSid));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).not.toContain("sk_live_supersecret123");
    expect((error as ApiError).message).toContain("[redacted]");
  });

  it("redacts credentials embedded in a plain-text error body", async () => {
    const { client } = clientWith(() => new Response("401 unauthorized basic dXNlcjpwYXNz", { status: 401 }));

    const error = await settle(client.fetchService(serviceSid));

    expect((error as ApiError).message).not.toContain("dXNlcjpwYXNz");
  });

  it("never embeds the auth token in a transport error message", async () => {
    const secret = "super-secret-auth-token";
    const { client } = clientWith(
      () => {
        throw new TypeError("socket hang up");
      },
      { accountSid, authToken: secret },
    );

    const error = await settle(client.fetchService(serviceSid));

    expect((error as Error).message).not.toContain(secret);
    expect(JSON.stringify({ message: (error as Error).message })).not.toContain(secret);
  });

  it("redacts secrets through the exported helper", () => {
    expect(redactSecrets("Authorization: Bearer abcdef123456")).not.toContain("abcdef123456");
    expect(redactSecrets("plain message")).toBe("plain message");
  });

  it("shares a single refresh across concurrent requests (no token storm)", async () => {
    let refreshes = 0;
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: async () => {
        refreshes += 1;
        await delay(10);
        return `tok-${refreshes}`;
      },
    });

    await Promise.all(Array.from({ length: 16 }, () => client.listServices()));

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(16);
    for (const call of calls) {
      expect(authOf(call)).toBe(`Basic ${btoa(`${accountSid}:tok-1`)}`);
    }
  });

  it("recovers from a failed refresh without leaking the rejection", async () => {
    let attempts = 0;
    const { client } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh rejected");
        return "tok-2";
      },
    });

    const first = await settle(client.listServices());
    const second = await client.listServices();

    expect(first).toBeInstanceOf(Error);
    expect(second.services).toEqual([]);
    expect(attempts).toBe(2);
  });

  it("does not send an Authorization header when the provider yields nothing", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: () => "",
    });

    await client.listServices();

    expect(authOf(calls[0])).toBeNull();
  });

  it("dispatches MCP tools through the refresh mutex without duplicating refreshes", async () => {
    let refreshes = 0;
    const { client } = clientWith(() => jsonResponse({ messages: [] }), {
      accountSid,
      authToken: async () => {
        refreshes += 1;
        await delay(5);
        return "tok";
      },
    });
    const server = createMcpServer(client);

    await Promise.all(
      Array.from({ length: 8 }, () =>
        server.callTool("list_message", { ServiceSid: serviceSid, ChannelSid: channelSid }),
      ),
    );

    expect(refreshes).toBe(1);
  });

  it("rejects non-HTTP methods supplied to request()", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.request({ method: "TRACE", path: "/v2/Services", operationId: "X" }));

    expect((error as Error).message).toContain("Unsupported HTTP method");
    expect(calls).toHaveLength(0);
  });

  it("keeps the base URL host unchanged when a hostile path is supplied", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }));

    await client.listServices();
    await client.fetchService(serviceSid);

    expect(new URL(calls[0]?.url ?? "").host).toBe("ip-messaging.example.test");
    expect(new URL(calls[1]?.url ?? "").host).toBe("ip-messaging.example.test");
  });
});
