import { describe, expect, test } from "bun:test";
import {
  AppMeshClient,
  appendQuery,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";
import {
  SecurityError,
  TokenGate,
  boundedNamePattern,
  redactSecrets,
  sanitizePayload,
} from "../src/security";

const BASE = "https://appmesh.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function firstCall(calls: RecordedCall[]): RecordedCall {
  const call = calls[0];
  if (call === undefined) {
    throw new Error("no request was recorded");
  }
  return call;
}

function codeOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof SecurityError) {
      return error.code;
    }
    return error instanceof Error ? error.name : "unknown";
  }
  return "no-error";
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("red-team: SSRF and origin override", () => {
  test("a protocol-relative path cannot retarget the request origin", () => {
    expect(codeOf(() => resolveSameOrigin(BASE, "//evil.example.com/collect"))).toBe(
      "foreign-origin"
    );
    expect(codeOf(() => resolveSameOrigin(BASE, "/\\evil.example.com/collect"))).toBe(
      "foreign-origin"
    );
    expect(resolveSameOrigin(BASE, "/v20190125/meshes")).toBe(`${BASE}/v20190125/meshes`);
  });

  test("a base URL with embedded credentials is refused instead of forwarded", () => {
    const client = new AppMeshClient({ baseUrl: "https://user:pass@evil.example.com" });
    expect(codeOf(() => client.buildUrl("/v20190125/meshes"))).toBe("origin-override");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("dot segments, encoded slashes and backslashes are refused", () => {
    const hostile = ["..", "../..", "a/../b", "%2e%2e", "a%2f..", "a\\b", "a?b", "a#b"];
    for (const value of hostile) {
      expect(codeOf(() => fillPath("/v20190125/meshes/{meshName}", { meshName: value }))).toBe(
        "path-traversal"
      );
    }
    expect(fillPath("/v20190125/meshes/{meshName}", { meshName: "my-mesh" })).toBe(
      "/v20190125/meshes/my-mesh"
    );
  });

  test("an encoded traversal in the request path is refused before fetch", () => {
    const { fetch, calls } = mockFetch();
    const client = new AppMeshClient({ fetch });
    expect(codeOf(() => client.buildUrl("/v20190125/meshes/%2e%2e/%2e%2e/admin"))).toBe(
      "path-encoded-separator"
    );
    expect(codeOf(() => client.buildUrl("/v20190125/../../admin"))).toBe("path-traversal");
    expect(calls).toHaveLength(0);
  });

  test("the MCP schema rejects traversal in a path parameter", () => {
    const tool = findTool("DescribeMesh");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ meshName: "../admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ meshName: "my-mesh" }).success).toBe(true);
  });
});

describe("red-team: prototype pollution", () => {
  test("pollution keys are stripped from a request body before it is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppMeshClient({ fetch });
    const body = JSON.parse('{"meshName":"m","__proto__":{"polluted":true}}') as JsonObject;

    await client.createMesh(body);

    const sent = JSON.parse(firstCall(calls).body ?? "{}") as Record<string, unknown>;
    expect(sent.meshName).toBe("m");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizePayload returns null-prototype containers and drops constructor keys", () => {
    const dirty = JSON.parse('{"constructor":{"prototype":{"x":1}},"safe":[{"__proto__":1}]}');
    const clean = sanitizePayload(dirty) as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("pollution keys in query parameters are ignored", () => {
    const query = JSON.parse('{"__proto__":"x","limit":5}') as JsonObject;
    expect(appendQuery("/v20190125/meshes", query)).toBe("/v20190125/meshes?limit=5");
  });

  test("the MCP payload schema rejects a pollution key", () => {
    const tool = findTool("CreateMesh");
    const hostile = JSON.parse('{"body":{"__proto__":{"polluted":true}}}');
    expect(tool?.inputSchema.safeParse(hostile).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { meshName: "m" } }).success).toBe(true);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("a CRLF in a custom header value is refused before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppMeshClient({ fetch });
    await expect(
      client.createMesh({ meshName: "m" }, { headers: { "X-Trace": "abc\r\nX-Injected: 1" } })
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("framing headers cannot be overridden and names must be tokens", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppMeshClient({ fetch });
    await expect(
      client.createMesh({ meshName: "m" }, { headers: { Host: "evil.example.com" } })
    ).rejects.toBeInstanceOf(SecurityError);
    await expect(
      client.createMesh({ meshName: "m" }, { headers: { "Bad Name": "x" } })
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("a CRLF in a query value is refused", () => {
    expect(codeOf(() => appendQuery("/v20190125/meshes", { nextToken: "a\r\nb" }))).toBe(
      "query-injection"
    );
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("a deeply nested payload is refused instead of recursing without bound", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    expect(codeOf(() => sanitizePayload(nested))).toBe("payload-depth");
    expect(findTool("CreateMesh")?.inputSchema.safeParse({ body: nested }).success).toBe(false);
  });

  test("an oversized array is refused", () => {
    const big = Array.from({ length: 5000 }, (_value, index) => index);
    expect(codeOf(() => sanitizePayload(big))).toBe("payload-size");
  });

  test("the name pattern rejects a long near-miss input in linear time", () => {
    const pattern = boundedNamePattern("");
    const hostile = `${"a".repeat(50_000)}/`;
    const started = Date.now();
    expect(pattern.test(hostile)).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
    expect(pattern.test("my-mesh")).toBe(true);
  });
});

describe("red-team: credential leakage and refresh races", () => {
  test("error messages and diagnostics never carry the token", () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.SUPER-SECRET-TOKEN.sig";
    const message = redactSecrets(`request failed with Bearer ${secret} for mesh`);
    expect(message).not.toContain("SUPER-SECRET-TOKEN");
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent refreshes mint exactly one token and share it", async () => {
    const gate = new TokenGate();
    let minted = 0;
    const loader = async (): Promise<string> => {
      minted += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const results = await Promise.all([
      gate.run("key-1", loader),
      gate.run("key-1", loader),
      gate.run("key-1", loader),
    ]);
    expect(minted).toBe(1);
    expect(results).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
  });

  test("a failed refresh is redacted and releases the gate for a retry", async () => {
    const gate = new TokenGate();
    const failing = (): Promise<string> =>
      Promise.reject(new Error("refresh rejected for token=abc123"));
    let first = "";
    try {
      await gate.run("key-2", failing);
    } catch (error) {
      first = messageOf(error);
    }
    expect(first).toContain("[REDACTED]");
    expect(first).not.toContain("abc123");
    const recovered = await gate.run("key-2", () => Promise.resolve("ok"));
    expect(recovered).toBe("ok");
  });
});

describe("red-team: MCP handler refuses hostile input", () => {
  test("callTool rejects a traversal payload without touching the network", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppMeshClient({ fetch });
    await expect(callTool("DescribeMesh", { meshName: "../../admin" }, client)).rejects.toThrow(
      /Invalid input/
    );
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects an oversized payload without touching the network", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppMeshClient({ fetch });
    const huge = "x".repeat(70_000);
    await expect(callTool("CreateMesh", { body: { meshName: huge } }, client)).rejects.toThrow(
      /Invalid input/
    );
    expect(calls).toHaveLength(0);
  });
});
