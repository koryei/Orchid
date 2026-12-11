import { describe, expect, test } from "bun:test";
import {
  SERVICE_TARGET_PREFIX,
  ServiceDiscoveryClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { UnsafeRequestError, inspectPayload, isUnsafePath, sanitizeHeaders } from "../src/sanitize";
import { findTool } from "../src/mcp";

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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

const SAFE_PATH = `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetService`;

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, absolute, backslash and encoded foreign hosts", () => {
    const client = createClient();
    const vectors = [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "https://evil.example.com/steal",
      "/%2f%2fevil.example.com",
      "/\t//evil.example.com",
    ];
    for (const vector of vectors) {
      expect(() => client.buildUrl(vector)).toThrow(UnsafeRequestError);
    }
    expect(client.buildUrl(SAFE_PATH)).toBe(
      `https://servicediscovery.us-east-1.amazonaws.com${SAFE_PATH}`
    );
  });

  test("refuses non-HTTP base URLs so credentials cannot be sent to a local file", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/")).toThrow(
      UnsafeRequestError
    );
    expect(() => createClient({ baseUrl: "ftp://evil.example.com" }).buildUrl("/")).toThrow(
      UnsafeRequestError
    );
  });
});

describe("redteam: path traversal", () => {
  test("detects dot segments, encoded dots and encoded slashes", () => {
    const vectors = [
      "/../admin",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/a/%2e%2e/b",
      "/..%2f..%2fsecret",
      "/a/..%5c..",
      "/a/%252e%252e/b",
    ];
    for (const vector of vectors) {
      expect(isUnsafePath(vector)).toBe(true);
      expect(() => createClient().buildUrl(vector)).toThrow(UnsafeRequestError);
    }
    expect(isUnsafePath(SAFE_PATH)).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype carriers before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceDiscoveryClient({ fetch });

    const polluted = JSON.parse('{"Id":"ns-1","__proto__":{"polluted":"yes"}}') as JsonObject;
    await expect(client.invoke("GetNamespace", polluted)).rejects.toThrow(UnsafeRequestError);

    const nested = JSON.parse(
      '{"ResourceARN":"arn:aws:servicediscovery:us-east-1:1:namespace/ns-1","Tags":[{"Key":"k","Value":"v","constructor":{"prototype":{"polluted":"yes"}}}]}'
    ) as JsonObject;
    await expect(client.invoke("TagResource", nested)).rejects.toThrow(UnsafeRequestError);

    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schemas refuse polluted inputs", () => {
    const tool = findTool("GetNamespace");
    expect(tool).toBeDefined();
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    expect(tool?.inputSchema.safeParse(polluted).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Id: "ns-1" }).success).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses line breaks, null bytes, malformed names and oversized headers", async () => {
    expect(() => createClient({ headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow(
      UnsafeRequestError
    );
    expect(() => sanitizeHeaders({ "X-Trace": "ok\nX-Evil: 1" })).toThrow(UnsafeRequestError);
    expect(() => sanitizeHeaders({ "X-Trace": "ok\0X-Evil: 1" })).toThrow(UnsafeRequestError);
    expect(() => sanitizeHeaders({ "Bad Name": "value" })).toThrow(UnsafeRequestError);
    expect(() => sanitizeHeaders({ "X-Long": "a".repeat(9000) })).toThrow(UnsafeRequestError);
    expect(sanitizeHeaders({ "X-Trace": "safe" })).toEqual({ "X-Trace": "safe" });

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceDiscoveryClient({ fetch });
    await expect(
      client.getNamespace({ Id: "ns-1" }, { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow(UnsafeRequestError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: oversized and deeply nested payloads", () => {
  test("refuses deep nesting, wide maps, huge arrays and giant strings", () => {
    let deep: unknown = "leaf";
    for (let level = 0; level < 5000; level += 1) {
      deep = { child: deep };
    }
    expect(inspectPayload(deep)).toBe("payload exceeds the maximum nesting depth");

    const wide: Record<string, number> = {};
    for (let index = 0; index < 5000; index += 1) {
      wide[`key-${index}`] = index;
    }
    expect(inspectPayload(wide)).toBe("payload contains too many keys");
    expect(inspectPayload(new Array<string>(5000).fill("x"))).toBe(
      "payload contains an oversized array"
    );
    expect(inspectPayload({ Name: "a".repeat(70000) })).toBe(
      "payload contains an oversized string"
    );
  });

  test("long adversarial strings are inspected in linear time", () => {
    const adversarial = `${"a-".repeat(40000)}${"!".repeat(4000)}`;
    const started = Date.now();
    expect(inspectPayload({ Name: adversarial })).toBe("payload contains an oversized string");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("the client refuses oversized bodies before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceDiscoveryClient({ fetch });
    let deep: unknown = "leaf";
    for (let level = 0; level < 5000; level += 1) {
      deep = { child: deep };
    }
    await expect(
      client.invoke("GetNamespace", { Id: "ns-1", Properties: deep })
    ).rejects.toThrow(UnsafeRequestError);
    await expect(
      client.invoke("GetNamespace", { Id: "ns-1", Description: "a".repeat(70000) })
    ).rejects.toThrow(UnsafeRequestError);
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas bound nesting and string length", () => {
    const tool = findTool("CreateService");
    expect(tool).toBeDefined();
    let deep: unknown = "leaf";
    for (let level = 0; level < 60; level += 1) {
      deep = { child: deep };
    }
    expect(tool?.inputSchema.safeParse({ Name: "backend", DnsConfig: deep }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Name: "a".repeat(2000) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Name: "backend" }).success).toBe(true);
  });
});

describe("redteam: credential leakage and concurrent requests", () => {
  test("never leaks an auth token into an error message", async () => {
    const token = "super-secret-session-token-value";
    const { fetch } = mockFetch(() => {
      throw new Error(`socket failed while sending Authorization: Bearer ${token}`);
    });
    const client = new ServiceDiscoveryClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: `Bearer ${token}` },
    });

    let caught: unknown;
    try {
      await client.getNamespace({ Id: "ns-1" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("concurrent requests keep their own credentials and never cross-contaminate", async () => {
    const seen: Array<string | null> = [];
    const { fetch } = mockFetch((call) => {
      seen.push(call.headers.get("Authorization"));
      return json({});
    });
    const client = createClient({ fetch });
    const tokens = Array.from({ length: 12 }, (_unused, index) => `token-${index}`);

    await Promise.all(
      tokens.map((token, index) =>
        client.getNamespace(
          { Id: `ns-${index}` },
          { headers: { Authorization: `Bearer ${token}` } }
        )
      )
    );

    expect(seen).toHaveLength(tokens.length);
    for (const token of tokens) {
      expect(seen.filter((value) => value === `Bearer ${token}`)).toHaveLength(1);
    }
    expect(seen.includes(null)).toBe(false);
  });
});
