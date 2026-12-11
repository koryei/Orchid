import { describe, expect, test } from "bun:test";
import {
  NetworkFirewallApiError,
  NetworkFirewallClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { callTool, findTool } from "../src/mcp";
import { createRefreshGate, redactSecrets, sanitizePayload } from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://network-firewall.us-east-1.amazonaws.com";
const VALID_FIREWALL = {
  FirewallName: "edge",
  FirewallPolicyArn: "arn:aws:network-firewall:us-east-1:1:firewall-policy/p",
  VpcId: "vpc-1",
  SubnetMappings: [{ SubnetId: "subnet-1" }],
};

async function messageOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that smuggles credentials or a foreign host", () => {
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      /origin/
    );
    expect(() => createClient({ baseUrl: "https://network-firewall.us-east-1.amazonaws.com@evil.example.com" })).toThrow(
      /origin/
    );
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow(/non-HTTP/);
    expect(() => createClient({ baseUrl: "https://evil.example.com\r\nHost: x" })).toThrow(
      /control characters/
    );
  });

  test("refuses protocol-relative, backslash and encoded origin overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%2f%2fevil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/http://evil.example.com")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Ping")).toBe(`${BASE}/#X-Amz-Target=Ping`);
  });
});

describe("redteam: path traversal in path and query parameters", () => {
  test("refuses literal and percent-encoded parent-directory segments", () => {
    const client = createClient();
    expect(() => client.buildUrl("/#X-Amz-Target=../../admin")).toThrow(/traversal/);
    expect(() => client.buildUrl("/%2e%2e/%2e%2e/admin")).toThrow(/traversal/);
    expect(() => client.buildUrl("/%2E%2E%2Fadmin")).toThrow(/traversal/);
    expect(() => client.buildUrl("/%zz")).toThrow(/percent-encoding/);
  });

  test("refuses traversal in query values and encodes slashes instead of passing them through", () => {
    expect(() => appendQuery("/p", { NextToken: "../../admin" })).toThrow(/traversal/);
    expect(() => appendQuery("/p", { NextToken: "%2e%2e%2fadmin" })).toThrow(/traversal/);
    expect(() => appendQuery("/p", { NextToken: "a\r\nX-Injected: 1" })).toThrow(
      /control characters/
    );
    const safe = appendQuery("/p", { NextToken: "cursor/2?next=1" });
    expect(safe).toContain("cursor%2F2%3Fnext%3D1");
    expect(safe).not.toContain("/2");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkFirewallClient({ fetch });

    await expect(
      client.createFirewall(JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject)
    ).rejects.toThrow(/payload key __proto__/);
    await expect(
      client.createFirewall(
        JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as JsonObject
      )
    ).rejects.toThrow(/payload key constructor/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("returns prototype-free copies from sanitizePayload", () => {
    const source = JSON.parse('{"Tags":[{"Key":"k","Value":"v"}]}') as Record<string, unknown>;
    const copy = sanitizePayload(source) as Record<string, unknown>;
    expect(Object.getPrototypeOf(copy)).toBeNull();
    expect(JSON.stringify(copy)).toBe(JSON.stringify(source));
    expect(() => sanitizePayload(JSON.parse('{"a":{"__proto__":{"x":1}}}'))).toThrow(
      /payload key __proto__/
    );
  });

  test("MCP payload schemas reject polluting keys", () => {
    const tool = findTool("CreateRuleGroup");
    const result = tool?.inputSchema.safeParse({
      RuleGroupName: "g",
      Type: "STATEFUL",
      Capacity: 1,
      RuleGroup: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(result?.success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses header values and names carrying control characters", async () => {
    expect(
      () => new NetworkFirewallClient({ headers: { "X-Test": "ok\r\nX-Evil: 1" } })
    ).toThrow(/unsafe value for header X-Test/);
    expect(
      () => new NetworkFirewallClient({ headers: JSON.parse('{"bad name":"v"}') as Record<string, string> })
    ).toThrow(/unsafe header name/);

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkFirewallClient({ fetch });
    await expect(
      client.describeFirewall({ FirewallName: "edge" }, { headers: { "X-Amz-Security-Token": "t\r\nX-Evil: 1" } })
    ).rejects.toThrow(/unsafe value for header/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payload denial of service", () => {
  test("refuses over-deep, over-wide and oversized payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkFirewallClient({ fetch });

    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.createFirewall(deep)).rejects.toThrow(/nested too deeply/);
    await expect(
      client.createFirewall({ Items: new Array(20_001).fill(1) })
    ).rejects.toThrow(/too many values/);
    await expect(client.createFirewall({ Blob: "x".repeat(2_000_001) })).rejects.toThrow(
      /oversized string/
    );
    expect(calls).toHaveLength(0);
  });

  test("MCP rule text and name schemas bound hostile input", () => {
    const rules = findTool("CreateRuleGroup")?.inputSchema;
    const manyLines = 'alert tcp any any -> any any (msg:"x";)\n'.repeat(20_001);
    expect(
      rules?.safeParse({ RuleGroupName: "g", Type: "STATEFUL", Capacity: 1, Rules: manyLines })
        .success
    ).toBe(false);
    const longLine = `alert tcp ${"a".repeat(5_000)}`;
    expect(
      rules?.safeParse({ RuleGroupName: "g", Type: "STATEFUL", Capacity: 1, Rules: longLine })
        .success
    ).toBe(false);
    const started = Date.now();
    expect(findTool("CreateFirewall")?.inputSchema.safeParse({ FirewallName: `${"a".repeat(50_000)}!` }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("error messages and stored bodies never contain the credential", async () => {
    const fakeKey = `AKIA${"ABCDEFGHIJKLMNOP"}`;
    const { fetch } = mockFetch(() =>
      json(
        {
          __type: "InvalidRequestException",
          Message: `denied for ${fakeKey} with token session_token=abc123`,
        },
        400
      )
    );
    const client = new NetworkFirewallClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFirewall({ FirewallName: "edge" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(NetworkFirewallApiError);
    const apiError = caught as NetworkFirewallApiError;
    const body = apiError.body as Record<string, unknown>;
    expect(apiError.message).not.toContain(fakeKey);
    expect(String(body.Message)).not.toContain(fakeKey);
    expect(String(body.Message)).not.toContain("abc123");
    expect(redactSecrets(`Authorization: Bearer ${fakeKey}`)).not.toContain(fakeKey);
  });

  test("MCP validation errors never echo the offending value", async () => {
    const fakeKey = `AKIA${"ABCDEFGHIJKLMNOP"}`;
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkFirewallClient({ fetch });
    const message = await messageOf(() =>
      callTool(
        "CreateFirewall",
        { ...VALID_FIREWALL, Description: `${"x".repeat(600)}${fakeKey}` },
        client
      )
    );
    expect(message).toContain("Invalid input");
    expect(message).not.toContain(fakeKey);
    expect(calls).toHaveLength(0);
  });

  test("concurrent refresh is single-flight and a failed refresh is not cached", async () => {
    let loads = 0;
    const gate = createRefreshGate(async () => {
      loads += 1;
      await Promise.resolve();
      return `token-${loads}`;
    });

    const [a, b, c] = await Promise.all([gate(), gate(), gate()]);
    expect(loads).toBe(1);
    expect(new Set([a, b, c])).toEqual(new Set(["token-1"]));
    expect(await gate()).toBe("token-2");

    let attempts = 0;
    const flaky = createRefreshGate(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "fresh";
    });
    await expect(flaky()).rejects.toThrow("refresh failed");
    expect(await flaky()).toBe("fresh");
    expect(attempts).toBe(2);
  });
});
