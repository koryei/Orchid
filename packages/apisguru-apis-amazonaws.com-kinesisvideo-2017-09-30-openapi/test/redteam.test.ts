import { describe, expect, test } from "bun:test";
import {
  KinesisVideoClient,
  SecurityError,
  createClient,
  redactSecrets,
  safeStringify,
  singleFlight,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { callTool, findTool, validateToolInput } from "../src/mcp";

const BASE = "https://kinesisvideo.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type FetchImpl = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function mockFetch(responder: () => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl: FetchImpl = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder();
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: 1 };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected the operation to be rejected");
}

describe("redteam: SSRF and origin override", () => {
  test("buildUrl refuses protocol-relative, backslash and CRLF paths", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(SecurityError);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/ok\r\nHost: evil.example.com")).toThrow(SecurityError);
    expect(() => resolveSameOrigin(BASE, "//@evil.example.com")).toThrow(/foreign origin/);
  });

  test("base URL overrides cannot switch scheme or smuggle credentials", () => {
    expect(() => new KinesisVideoClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      /only http and https/
    );
    let message = "";
    try {
      new KinesisVideoClient({ baseUrl: "http://user:hunter2@evil.example.com" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/credentials are not allowed/);
    expect(message.includes("hunter2")).toBe(false);
  });
});

describe("redteam: path traversal", () => {
  test("path parameters reject dot segments, encoded dot segments and separators", () => {
    const hostile = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "a/b", "a\\b", "%2E%2E"];
    for (const value of hostile) {
      expect(() => expandPath("/streams/{name}/tags", { name: value })).toThrow(SecurityError);
    }
    expect(expandPath("/streams/{name}/tags", { name: "cam-1" })).toBe("/streams/cam-1/tags");
  });

  test("query parameters reject traversal and CRLF instead of encoding them silently", () => {
    expect(() => appendQuery("/listStreams", { NextToken: "../../etc/passwd" })).toThrow(
      /Path traversal/
    );
    expect(() => appendQuery("/listStreams", { NextToken: "a%2fb" })).toThrow(/Path traversal/);
    expect(() => appendQuery("/listStreams", { NextToken: "ok\r\nX-Injected: 1" })).toThrow(
      /Control character/
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("hostile __proto__ payloads are refused and never pollute Object.prototype", () => {
    const payload = JSON.parse('{"__proto__":{"isPolluted":true},"StreamName":"cam-1"}') as Record<
      string,
      unknown
    >;
    expect(() => safeStringify(payload)).toThrow(/Forbidden key/);

    const probe: Record<string, unknown> = {};
    expect(probe.isPolluted).toBeUndefined();
  });

  test("constructor.prototype chains are refused before reaching the schema", async () => {
    const payload = JSON.parse(
      '{"StreamName":"cam-1","Tags":{"constructor":{"prototype":{"polluted":"yes"}}}}'
    ) as Record<string, unknown>;
    const error = await rejection(callTool("CreateStream", payload));
    expect(error).toBeInstanceOf(SecurityError);
    expect(error.message).toContain("Forbidden key");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("request headers with CRLF are rejected before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisVideoClient({ fetch });
    const error = await rejection(
      client.describeStream(
        { StreamName: "cam-1" },
        { headers: { "X-Trace": "value\r\nX-Evil: 1" } }
      )
    );
    expect(error).toBeInstanceOf(SecurityError);
    expect(error.message).toMatch(/Invalid header value/);
    expect(calls).toHaveLength(0);
  });

  test("header names and default headers are validated at construction", () => {
    expect(() => new KinesisVideoClient({ headers: { "X-Bad\r\nInjected": "1" } })).toThrow(
      /Invalid header name/
    );
    expect(() => new KinesisVideoClient({ headers: { "X-Ok": "a\nb" } })).toThrow(
      /Invalid header value/
    );
  });
});

describe("redteam: ReDoS, oversized payload and nesting denial of service", () => {
  test("deeply nested payloads are rejected before schema validation", async () => {
    const error = await rejection(
      callTool("StartEdgeConfigurationUpdate", {
        StreamName: "cam-1",
        EdgeConfig: deepObject(40),
      })
    );
    expect(error).toBeInstanceOf(SecurityError);
    expect(error.message).toMatch(/nesting is too deep/);
  });

  test("oversized strings and overly broad payloads are rejected", async () => {
    const huge = "a".repeat(70_000);
    const longError = await rejection(callTool("CreateStream", { StreamName: huge }));
    expect(longError).toBeInstanceOf(SecurityError);
    expect(longError.message).toMatch(/string is too long/);

    const wide = { StreamName: "cam-1", Tags: Array.from({ length: 20_000 }, (_v, i) => i) };
    const wideError = await rejection(callTool("CreateStream", wide));
    expect(wideError).toBeInstanceOf(SecurityError);
    expect(wideError.message).toMatch(/too large/);
  });

  test("schema validation reports the field path without echoing the payload", () => {
    const tool = findTool("CreateStream");
    expect(tool).toBeDefined();
    if (tool === undefined) {
      return;
    }
    let message = "";
    try {
      validateToolInput(tool.inputSchema, { StreamName: "" });
    } catch (caught) {
      message = (caught as Error).message;
    }
    expect(message).toMatch(/Invalid MCP tool input at: StreamName/);
    expect(message.includes("__proto__")).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("tokens never appear in thrown error messages", async () => {
    const token = "SECRET-SESSION-TOKEN-9f3a";
    const failing: FetchImpl = async () => {
      throw new Error(`network failure while using ${token}`);
    };
    const client = new KinesisVideoClient({
      fetch: failing as unknown as typeof globalThis.fetch,
      headers: { Authorization: token },
      maxRetries: 0,
    });
    const error = await rejection(client.describeStream({ StreamName: "cam-1" }));
    expect(error.message.includes(token)).toBe(false);
    expect(error.message).toContain("[REDACTED]");
  });

  test("API error messages and redacted text drop credentials", async () => {
    const token = "SECRET-SESSION-TOKEN-9f3a";
    const { fetch } = mockFetch(() => json({ message: `bad token ${token}` }, 400));
    const client = new KinesisVideoClient({
      fetch,
      headers: { "X-Amz-Security-Token": token },
      maxRetries: 0,
    });
    const error = await rejection(client.describeStream({ StreamName: "cam-1" }));
    expect(error.message.includes(token)).toBe(false);
    expect(redactSecrets(`Bearer ${token}`).includes(token)).toBe(false);
    expect(redactSecrets("AKIAABCDEFGHIJKLMNOP").includes("AKIAABCDEFGHIJKLMNOP")).toBe(false);
    expect(
      redactSecrets("https://x.test/?X-Amz-Signature=sig123&X-Amz-Credential=cred").includes("sig123")
    ).toBe(false);
  });

  test("concurrent refreshes collapse into exactly one in-flight token refresh", async () => {
    let refreshes = 0;
    const refresh = singleFlight(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const results = await Promise.all([refresh(), refresh(), refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    await refresh();
    expect(refreshes).toBe(2);
  });
});
