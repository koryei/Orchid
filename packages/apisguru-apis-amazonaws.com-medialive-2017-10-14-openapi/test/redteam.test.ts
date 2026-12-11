import { describe, expect, test } from "bun:test";
import { MediaLiveClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { SecurityError, jsonBudgetProblem, redactSecrets, sanitizeValue, serializeBody } from "../src/security";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";

const BASE = "https://medialive.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function firstCall(calls: RecordedCall[]): RecordedCall {
  const call = calls[0];
  if (call === undefined) {
    throw new Error("no call recorded");
  }
  return call;
}

async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected the attack to be refused");
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative and absolute paths never leave the service origin", () => {
    for (const hostile of ["//evil.example.com/prod/channels", "https://evil.example.com/x", "/\\evil.example.com"]) {
      expect(() => resolveSameOrigin(BASE, hostile)).toThrow(/foreign origin/);
    }
    expect(resolveSameOrigin(BASE, "/prod/channels")).toBe(`${BASE}/prod/channels`);
  });

  test("hostile baseUrl override cannot be smuggled through a path parameter", () => {
    const client = new MediaLiveClient({ baseUrl: "https://attacker.example.net" });
    expect(() => client.buildUrl("//evil.example.com/prod/channels")).toThrow(/foreign origin/);
    expect(client.buildUrl("/prod/channels").startsWith("https://attacker.example.net/")).toBe(true);
  });

  test("control characters used to obfuscate the origin are refused", () => {
    expect(() => resolveSameOrigin(BASE, "/\u0009/evil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/prod/\u0000channels")).toThrow(/foreign origin/);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, backslashes and encoded separators are refused", () => {
    for (const hostile of ["../etc/passwd", "..%2f..%2fetc", "%2e%2e/channels", "a/../../b", "..\\windows"]) {
      expect(() => encodePathParam(hostile)).toThrow(/Unsafe path parameter/);
    }
    expect(encodePathParam("1234567")).toBe("1234567");
  });

  test("fillPath refuses traversal in a real template", () => {
    expect(() => fillPath("/prod/channels/{channelId}", { channelId: "../../admin" })).toThrow(
      /Unsafe path parameter/
    );
    expect(fillPath("/prod/channels/{channelId}", { channelId: "1234567" })).toBe("/prod/channels/1234567");
  });

  test("the SDK refuses a traversal path parameter before any network call", () => {
    const { fetch, calls } = recordingFetch();
    const client = new MediaLiveClient({ fetch });
    expect(() => client.describeChannel({ channelId: "../../prod/tags" })).toThrow(/Unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeValue drops __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}') as unknown;
    const clean = sanitizeValue(hostile) as Record<string, unknown>;
    expect(clean.ok).toBe(1);
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBeNull();
  });

  test("serializeBody neutralises a polluting body while keeping real fields", () => {
    const payload = JSON.parse('{"__proto__":{"admin":true},"name":"ch"}') as JsonObject;
    const text = serializeBody(payload);
    expect(text).toBe('{"name":"ch"}');
    expect((JSON.parse(text) as JsonObject).admin).toBeUndefined();
  });

  test("polluting query keys are dropped from the request URL", () => {
    const hostileQuery = JSON.parse('{"__proto__":"x","constructor":"y","maxResults":5}') as Record<
      string,
      string | number
    >;
    expect(appendQuery("/prod/channels", hostileQuery)).toBe("/prod/channels?maxResults=5");
  });

  test("the MCP body schema strips polluting keys before the transport sees them", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MediaLiveClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"admin":true},"name":"ch"}') as JsonObject;
    await callTool("CreateChannel", { body: hostile }, client);
    const sent = JSON.parse(firstCall(calls).body ?? "{}") as JsonObject;
    expect(sent.name).toBe("ch");
    expect(Object.keys(sent)).toEqual(["name"]);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF are refused by the transport", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MediaLiveClient({ fetch });
    const err = await rejection(client.listChannels({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } }));
    expect(err).toBeInstanceOf(SecurityError);
    expect((err as SecurityError).code).toBe("HEADER_VALUE_INVALID");
    expect(calls).toHaveLength(0);
  });

  test("a CRLF payload in client defaults is refused at construction time", () => {
    expect(() => new MediaLiveClient({ headers: { Authorization: "Bearer x\r\nX-Evil: 1" } })).toThrow(
      /control characters/
    );
  });

  test("the MCP headers schema refuses CRLF and invalid header names", () => {
    const schema = findTool("ListChannels")?.inputSchema;
    expect(schema).toBeDefined();
    const crlf = schema?.safeParse({ headers: { "X-Trace": "a\r\nb" } });
    const badName = schema?.safeParse({ headers: { "Bad Name": "v" } });
    expect(crlf?.success).toBe(false);
    expect(badName?.success).toBe(false);
    expect(schema?.safeParse({ headers: { "X-Trace": "safe" } }).success).toBe(true);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused without exhausting the stack", () => {
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let i = 0; i < 500; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    expect(jsonBudgetProblem(root)).toBe("Request body nesting is too deep");
    expect(() => serializeBody(root)).toThrow(/too deep/);
  });

  test("oversized bodies are refused", () => {
    expect(() => serializeBody({ blob: "a".repeat(1_100_000) })).toThrow(/size limit/);
  });

  test("the MCP schema rejects pathological ARNs in linear time", () => {
    const schema = findTool("ListTagsForResource")?.inputSchema;
    expect(schema).toBeDefined();
    const started = performance.now();
    const result = schema?.safeParse({ resourceArn: `arn:aws:${":".repeat(4000)}` });
    const elapsed = performance.now() - started;
    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("oversized query values are refused", () => {
    expect(() => appendQuery("/prod/channels", { nextToken: "t".repeat(9000) })).toThrow(/oversized query value/);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redactSecrets removes bearer tokens, signatures and access key ids", () => {
    const text = "Authorization: Bearer eyJhbGciOi.payload.sig X-Amz-Signature=deadbeef AKIAIOSFODNN7EXAMPLE";
    const redacted = redactSecrets(text);
    expect(redacted).not.toContain("eyJhbGciOi.payload.sig");
    expect(redacted).not.toContain("deadbeef");
    expect(redacted).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(redacted).toContain("Bearer [redacted]");
  });

  test("transport errors never echo the credential-bearing URL", async () => {
    const failing = async (): Promise<Response> => {
      throw new Error("boom https://medialive.amazonaws.com/x?X-Amz-Signature=sekrit&token=Bearer%20abc.def");
    };
    const client = new MediaLiveClient({ fetch: failing as unknown as typeof globalThis.fetch, maxRetries: 0 });
    const err = await rejection(client.listChannels());
    expect(err.message).not.toContain("sekrit");
    expect(err.message).not.toContain("abc.def");
    expect(err.message).toContain("[redacted]");
  });

  test("a concurrent refresh storm issues exactly one request per call with a stable token", async () => {
    const seen: string[] = [];
    const fetchImpl = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new MediaLiveClient({
      fetch: fetchImpl as typeof globalThis.fetch,
      headers: { Authorization: "Bearer token-0" },
    });
    await Promise.all([client.listChannels(), client.listChannels(), client.listChannels()]);
    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(1);
    expect(seen[0]).toBe("Bearer token-0");
  });

  test("a hostile MCP input cannot inject an Authorization header through a path parameter", () => {
    const schema = findTool("DescribeChannel")?.inputSchema;
    expect(schema).toBeDefined();
    expect(schema?.safeParse({ channelId: "1\r\nAuthorization: Bearer evil" }).success).toBe(false);
    expect(schema?.safeParse({ channelId: "1234567" }).success).toBe(true);
  });

  test("every MCP tool exposes a bounded schema that refuses a hostile payload", () => {
    expect(MCP_TOOLS).toHaveLength(62);
    const hostile = { headers: { "X-Trace": "a\r\nb" }, nextToken: "t".repeat(5000) };
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    }
  });
});
