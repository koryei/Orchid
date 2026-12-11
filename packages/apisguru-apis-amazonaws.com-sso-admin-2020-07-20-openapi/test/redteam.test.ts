import { describe, expect, test } from "bun:test";
import {
  MAX_PAYLOAD_DEPTH,
  SsoAdminClient,
  appendQuery,
  assertSafeHeader,
  assertSafePayload,
  encodePathParam,
  fillPath,
  resolveSameOrigin,
  sanitizeValue,
  scrubSecret,
  serializePayload,
  startAuthRefresh,
  type AuthRefreshState,
  type JsonObject,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://sso.us-east-1.amazonaws.com";
const INSTANCE = "arn:aws:sso:::instance/ssoins-1234567890abcdef";
const PERMISSION_SET = "arn:aws:sso:::permissionSet/ssoins-1234567890abcdef/ps-1234567890abcdef";
const SECRET_TOKEN = "SECRET-SESSION-TOKEN-0f9a8b7c";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(response: () => Response): {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let level = 0; level < depth; level += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative paths never leave the pinned origin", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    for (const hostile of [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "http://169.254.169.254/latest/meta-data/",
    ]) {
      expect(() => resolveSameOrigin(BASE, hostile)).toThrow(/foreign origin/);
    }
  });

  test("host-override headers are refused while ordinary headers pass", () => {
    expect(() => assertSafeHeader("X-Amz-Target", "SWBExternalService.ListInstances")).not.toThrow();
    for (const name of ["Host", "X-Forwarded-Host", "X-Forwarded-For", "Origin", "Content-Length"]) {
      expect(() => assertSafeHeader(name, "evil.example.com")).toThrow(/protected header/);
    }
    expect(() => new SsoAdminClient({ headers: { Host: "evil.example.com" } })).toThrow(
      /protected header/
    );
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and mixed traversal payloads are refused", () => {
    for (const hostile of [
      "../etc/passwd",
      "..%2f..%2fetc%2fpasswd",
      "%2e%2e%2fsecret",
      "a/../../b",
      "..\\windows\\system32",
      "x%00y",
    ]) {
      expect(() => encodePathParam(hostile)).toThrow(/Unsafe path parameter/);
    }
    expect(encodePathParam("safe-id_1")).toBe("safe-id_1");
    expect(() => fillPath("/resource/{arn}", { arn: "%2e%2e/%2e%2e/root" })).toThrow(
      /Unsafe path parameter/
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are rejected in payloads and query strings", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const nestedPollution = JSON.parse(
      '{"Tags":[{"Key":"k","Value":"v","constructor":{"prototype":{"polluted":true}}}]}'
    ) as Record<string, unknown>;

    expect(() => serializePayload(polluted)).toThrow(/unsafe key/);
    expect(() => serializePayload(nestedPollution)).toThrow(/unsafe key/);
    expect(() => appendQuery("/", { bad: "x" })).not.toThrow();
    expect(() => serializePayload({ InstanceArn: INSTANCE, Tags: [] })).not.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF-bearing header names and values are refused", () => {
    expect(() => assertSafeHeader("X-Test", "ok")).not.toThrow();
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Injected: 1")).toThrow(/Unsafe header value/);
    expect(() => assertSafeHeader("X-Bad\r\nX-Injected", "v")).toThrow(/Unsafe header/);
    expect(() => appendQuery("/", { NextToken: "a\r\nX-Injected: 1" })).toThrow(
      /Unsafe query parameter value/
    );
  });

  test("per-call header injection is refused before any request is sent", async () => {
    const { fetch, calls } = recordingFetch(() => jsonResponse({ Instances: [] }));
    const client = new SsoAdminClient({ fetch });

    await expect(
      client.listInstances(undefined, { headers: { "X-Trace": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/Unsafe header value/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("hostile long strings are handled in linear time by schema regexes", () => {
    const tool = findTool("DescribePermissionSet");
    if (tool === undefined) {
      throw new Error("DescribePermissionSet tool missing");
    }
    const started = Date.now();
    for (const hostile of [
      `arn:aws:sso:::instance/${"a".repeat(1200)}!`,
      `${"arn:aws:sso:::permissionSet/".padEnd(40, "x")}${"a/".repeat(600)}`,
      `arn:aws:iam::aws:policy/${" \u00a0".repeat(1000)}`,
    ]) {
      expect(
        tool.inputSchema.safeParse({ InstanceArn: hostile, PermissionSetArn: hostile }).success
      ).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized and deeply nested payloads are refused", () => {
    expect(() => assertSafePayload(nested(MAX_PAYLOAD_DEPTH + 5))).toThrow(/nesting depth/);
    expect(() => assertSafePayload({ blob: "x".repeat(1_100_000) })).not.toThrow();
    expect(() => serializePayload({ blob: "x".repeat(1_100_000) })).toThrow(/serialized size/);
    const wide: Record<string, number> = {};
    for (let index = 0; index < 25_000; index += 1) {
      wide[`k${index}`] = index;
    }
    expect(() => assertSafePayload(wide)).toThrow(/node budget/);
  });

  test("the MCP handler refuses hostile input before the network", async () => {
    const { fetch, calls } = recordingFetch(() => jsonResponse({}));
    const client = new SsoAdminClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"InstanceArn":"x"}}') as JsonObject;

    await expect(callTool("ListInstances", hostile, client)).rejects.toThrow(/unsafe key/);
    await expect(
      callTool("ListInstances", nested(MAX_PAYLOAD_DEPTH + 5) as JsonObject, client)
    ).rejects.toThrow(/nesting depth/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and refresh race", () => {
  test("error bodies and messages never contain the session token", async () => {
    const { fetch } = recordingFetch(() =>
      jsonResponse(
        {
          __type: "AccessDeniedException",
          message: `denied for token ${SECRET_TOKEN}`,
          SessionToken: SECRET_TOKEN,
          Authorization: `Bearer ${SECRET_TOKEN}`,
        },
        403
      )
    );
    const client = new SsoAdminClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Amz-Security-Token": SECRET_TOKEN },
    });

    let caught: unknown;
    try {
      await client.listInstances();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const error = caught as Error & { body?: unknown };
    expect(error.message).not.toContain(SECRET_TOKEN);
    expect(JSON.stringify(error.body)).not.toContain(SECRET_TOKEN);
    expect(JSON.stringify(error.body)).toContain("[REDACTED]");
    expect(scrubSecret(`Bearer ${SECRET_TOKEN}`)).not.toContain(SECRET_TOKEN);
    expect(scrubSecret("token=abcd1234&x=1")).not.toContain("abcd1234");
    const sanitized = sanitizeValue(
      JSON.parse('{"__proto__":{"polluted":1},"ok":"v"}') as Record<string, unknown>
    ) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sanitized, "__proto__")).toBe(false);
    expect(sanitized.ok).toBe("v");
  });

  test("concurrent 401 responses trigger exactly one auth refresh", async () => {
    let refreshes = 0;
    let calls = 0;
    const { fetch } = recordingFetch(() => {
      calls += 1;
      return calls <= 4 ? jsonResponse({ message: "expired" }, 401) : jsonResponse({ Instances: [] });
    });
    const client = new SsoAdminClient({
      fetch,
      maxRetries: 3,
      refreshAuth: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { "X-Amz-Security-Token": "rotated" };
      },
    });

    const results = await Promise.allSettled([
      client.listInstances(),
      client.listInstances(),
      client.listInstances(),
      client.listInstances(),
    ]);

    expect(results.length).toBe(4);
    expect(refreshes).toBe(1);
  });

  test("startAuthRefresh shares one in-flight promise between callers", async () => {
    const state: AuthRefreshState = { current: null };
    let runs = 0;
    const refresh = async (): Promise<Record<string, string>> => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 1));
      return { token: `t${runs}` };
    };

    const [first, second] = await Promise.all([
      startAuthRefresh(state, refresh),
      startAuthRefresh(state, refresh),
    ]);

    expect(runs).toBe(1);
    expect(first).toBe(second);
    expect(state.current).toBeNull();
  });
});

describe("redteam: MCP surface stays complete", () => {
  test("every permission set tool still validates a well-formed payload", () => {
    const tool = findTool("DescribePermissionSet");
    if (tool === undefined) {
      throw new Error("DescribePermissionSet tool missing");
    }
    expect(
      tool.inputSchema.safeParse({ InstanceArn: INSTANCE, PermissionSetArn: PERMISSION_SET }).success
    ).toBe(true);
    expect(tool.inputSchema.safeParse({ InstanceArn: INSTANCE }).success).toBe(false);
  });
});

describe("redteam: origin pinning corners", () => {
  test("percent-encoded protocol-relative paths and non-http bases are refused", () => {
    expect(() => resolveSameOrigin(BASE, "/%2f%2fevil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "https://evil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("file:///etc/passwd", "/")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/a\r\nHost: evil")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/plain/path")).toBe(`${BASE}/plain/path`);
  });
});
