import { describe, expect, test } from "bun:test";
import { ConnectorsApiError, ConnectorsClient, buildUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import {
  assertHeaderName,
  assertSafeJson,
  checkBoundedJson,
  encodePathValue,
  redactSecrets,
  redactUrl,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const BASE = "https://connectors.googleapis.com";

function recordingFetch(status = 200, payload: unknown = {}): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

async function caught(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
  throw new Error("expected the operation to be refused");
}

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i++) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that embeds credentials to spoof an origin", () => {
    expect(() => buildUrl("https://user:pass@evil.example/", "/v1/{name}", { name: "operations/op-1" })).toThrow(
      "Base URL must not embed user credentials"
    );
  });

  test("refuses non-http base URLs and path parameters that cannot escape the origin", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    const url = buildUrl(BASE, "/v1/{name}", { name: "projects/p1/locations/global" });
    expect(url.startsWith(`${BASE}/v1/projects/p1/locations/global`)).toBe(true);
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "projects/p1/..%2f..%2fadmin" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, backslash and control characters in path parameters", () => {
    expect(() => encodePathValue("projects/../../admin")).toThrow("Unsafe path parameter");
    expect(() => encodePathValue("projects/%2e%2e/admin")).toThrow("Unsafe path parameter");
    expect(() => encodePathValue("projects\\..\\admin")).toThrow("Unsafe path parameter");
    expect(() => encodePathValue("projects/p1\r\nX-Injected: 1")).toThrow("control characters");
  });

  test("rejects encoded traversal in MCP resource names", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_connections");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ parent: "projects/p1/../../admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/%2e%2e/admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/__proto__/admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p1/locations/global" }).success).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses a JSON body carrying a polluting key and leaves the prototype intact", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new ConnectorsClient({ fetch, token: "t", maxRetries: 0 });
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;
    const err = await caught(client.createManagedZone("projects/p1/locations/global", hostile));
    expect(err.message).toContain("prototype-polluting key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses polluting query parameter names and nested polluted values", () => {
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "operations/op-1" }, hostileQuery)).toThrow(
      "prototype-polluting query parameter"
    );
    expect(() => assertSafeJson(JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}'))).toThrow(
      "prototype-polluting key"
    );
    expect(assertSafeJson({ a: [{ b: "ok" }] })).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses header values containing CR or LF before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new ConnectorsClient({
      fetch,
      token: "t",
      maxRetries: 0,
      headers: { "X-Test": "value\r\nX-Injected: 1" },
    });
    const err = await caught(client.listProviders("projects/p1"));
    expect(err.message).toContain("control characters");
    expect(calls).toHaveLength(0);
  });

  test("refuses header names outside the RFC 7230 token grammar", () => {
    expect(() => assertHeaderName("X-Bad\r\nInjected")).toThrow("Invalid HTTP header name");
    expect(() => assertHeaderName("X-Good")).not.toThrow();
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested and oversized JSON in MCP tool arguments", () => {
    const tool = MCP_TOOLS_BY_NAME.get("listen_event");
    expect(tool).toBeDefined();
    const nested = tool?.inputSchema.safeParse({
      resourcePath: "projects/p1/locations/l/connections/c",
      body: { payload: deepObject(12) },
    });
    expect(nested?.success).toBe(false);
    const huge = tool?.inputSchema.safeParse({
      resourcePath: "projects/p1/locations/l/connections/c",
      body: { payload: { blob: "a".repeat(5000) } },
    });
    expect(huge?.success).toBe(false);
    const ok = tool?.inputSchema.safeParse({
      resourcePath: "projects/p1/locations/l/connections/c",
      body: { payload: { blob: "a".repeat(16) } },
    });
    expect(ok?.success).toBe(true);
  });

  test("bounds node counts without consuming unbounded time", () => {
    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 600; i++) {
      wide[`k${i}`] = i;
    }
    expect(checkBoundedJson(wide, { maxDepth: 8, maxNodes: 512, maxStringLength: 4096 })).toContain("node count");
    expect(checkBoundedJson({ a: 1 }, { maxDepth: 8, maxNodes: 512, maxStringLength: 4096 })).toBeNull();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never leaks the API key or bearer token into an error message", async () => {
    const secret = "super-secret-api-key";
    const { fetch } = recordingFetch(500, { error: { message: "boom" } });
    const client = new ConnectorsClient({ fetch, apiKey: secret, maxRetries: 0 });
    const err = await caught(client.listProviders("projects/p1"));
    expect(err instanceof ConnectorsApiError).toBe(true);
    expect(err.message).not.toContain(secret);
    expect(err.message).toContain("REDACTED");
  });

  test("MCP validation errors never echo attacker supplied values", async () => {
    const { fetch } = recordingFetch();
    const client = new ConnectorsClient({ fetch, token: "t", maxRetries: 0 });
    const hostile = "leaky-token-value";
    const err = await caught(
      callMcpTool("list_connections", { parent: "projects/p1", filter: "x".repeat(5000) + hostile }, client)
    );
    expect(err.message).toContain("Invalid arguments for MCP tool");
    expect(err.message).not.toContain(hostile);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    const { fetch, calls } = recordingFetch();
    let refreshes = 0;
    const client = new ConnectorsClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listProviders("projects/p1"),
      client.listProviders("projects/p1"),
      client.listProviders("projects/p1"),
      client.listProviders("projects/p1"),
      client.listProviders("projects/p1"),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("redaction helpers strip secrets from URLs and free-form messages", () => {
    expect(redactUrl(`${BASE}/v1/projects/p1/providers?key=secret-value`)).not.toContain("secret-value");
    expect(redactSecrets("failed with token abc123xyz", ["abc123xyz"])).toBe("failed with token REDACTED");
  });
});
