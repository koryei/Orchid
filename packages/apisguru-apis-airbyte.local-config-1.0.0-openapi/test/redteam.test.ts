import { describe, expect, test } from "bun:test";
import { AirbyteApiError, AirbyteClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { callMcpTool, MCP_TOOLS_BY_NAME } from "../src/mcp";
import {
  MAX_PAYLOAD_BYTES,
  SecurityError,
  assertSafeHeader,
  assertSafePath,
  assertSafePayload,
  createSingleFlight,
  redactSecrets,
  redactUrl,
} from "../src/security";

const BASE = "http://localhost:8000/api";
const WORKSPACE_ID = "3f0a6b0e-4a1b-4d6c-9f0e-7c5b2d1a8e44";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch): AirbyteClient {
  return new AirbyteClient({ baseUrl: BASE, username: "airbyte", password: "password", fetch: fetchImpl, maxRetries: 0 });
}

function expectSecurityError(fn: () => unknown, code: string): void {
  let caught: unknown;
  let threw = false;
  try {
    fn();
  } catch (err) {
    caught = err;
    threw = true;
  }
  expect(threw).toBe(true);
  expect(caught instanceof SecurityError).toBe(true);
  expect((caught as SecurityError).code).toBe(code);
}

async function expectAsyncSecurityError(promise: Promise<unknown>, code: string): Promise<void> {
  const caught = await promise.then(
    () => undefined,
    (err: unknown) => err
  );
  expect(caught instanceof SecurityError).toBe(true);
  expect((caught as SecurityError).code).toBe(code);
}

function nested(depth: number): unknown {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("keeps the configured origin when the path tries a protocol-relative override", () => {
    const resolved = buildUrl(BASE, "//evil.example.com/steal");
    expect(new URL(resolved).origin).toBe("http://localhost:8000");
    expect(new URL(resolved).host).toBe("localhost:8000");
  });

  test("rejects non-http(s) base URLs and relative paths", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/health")).toThrow();
    expect(() => buildUrl("gopher://localhost:70", "/v1/health")).toThrow();
    expectSecurityError(() => assertSafePath("v1/health"), "PATH_RELATIVE");
  });

  test("rejects backslashes and control characters that could rewrite the authority", () => {
    expectSecurityError(() => assertSafePath("/\\evil.example.com/v1/health"), "PATH_CONTROL");
    expectSecurityError(() => assertSafePath("/v1/health\r\nHost: evil.example.com"), "PATH_CONTROL");
    expectSecurityError(() => assertSafePath("/v1/health\u0000"), "PATH_CONTROL");
  });

  test("never lets an attacker-supplied path change the host of a real request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { available: true }));
    const client = makeClient(fetch);
    await client.getHealthCheck();
    expect(calls[0]?.url.startsWith(`${BASE}/`)).toBe(true);
    expect(new URL(String(calls[0]?.url)).host).toBe("localhost:8000");
  });
});

describe("redteam: path traversal", () => {
  test("rejects plain, encoded and double-encoded traversal segments", () => {
    expectSecurityError(() => assertSafePath("/v1/../admin"), "PATH_TRAVERSAL");
    expectSecurityError(() => assertSafePath("/v1/./admin"), "PATH_TRAVERSAL");
    expectSecurityError(() => assertSafePath("/v1/%2e%2e/admin"), "PATH_ENCODED");
    expectSecurityError(() => assertSafePath("/v1/%252e%252e/admin"), "PATH_ENCODED");
    expectSecurityError(() => assertSafePath("/v1/..%2fadmin"), "PATH_ENCODED");
    expectSecurityError(() => assertSafePath("/v1/%2f..%2fadmin"), "PATH_ENCODED");
    expectSecurityError(() => assertSafePath("/v1/%5c..%5cadmin"), "PATH_ENCODED");
  });

  test("rejects over-long paths before any request is built", () => {
    expectSecurityError(() => assertSafePath(`/v1/${"a".repeat(4096)}`), "PATH_TOO_LONG");
  });

  test("accepts every legitimate SDK endpoint path", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(assertSafePath(endpoint.path)).toBe(endpoint.path);
      expect(new URL(buildUrl(BASE, endpoint.path)).origin).toBe("http://localhost:8000");
    }
  });

  test("traversal in a path parameter is rejected by the slug schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_workspace_by_slug");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ slug: "../../etc/passwd" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ slug: "%2e%2e%2fadmin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ slug: "..\\..\\windows" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ slug: "default" }).success).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in payloads", () => {
    expectSecurityError(() => assertSafePayload(JSON.parse('{"__proto__":{"polluted":true}}')), "PROTOTYPE_POLLUTION");
    expectSecurityError(
      () => assertSafePayload(JSON.parse('{"constructor":{"prototype":{"polluted":true}}}')),
      "PROTOTYPE_POLLUTION"
    );
    expectSecurityError(() => assertSafePayload({ nested: [{ prototype: 1 }] }), "PROTOTYPE_POLLUTION");
  });

  test("does not pollute Object.prototype through the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    await expectAsyncSecurityError(client.createWorkspace(hostile), "PROTOTYPE_POLLUTION");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("does not pollute Object.prototype through an MCP tool", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const hostile = JSON.parse('{"body":{"__proto__":{"polluted":"yes"}}}');
    await expectAsyncSecurityError(callMcpTool("create_workspace", hostile, client), "PROTOTYPE_POLLUTION");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CR, LF and NUL in header values and invalid header names", () => {
    expectSecurityError(() => assertSafeHeader("X-Tenant", "acme\r\nHost: evil.example.com"), "HEADER_INJECTION");
    expectSecurityError(() => assertSafeHeader("X-Tenant", "acme\nSet-Cookie: admin=1"), "HEADER_INJECTION");
    expectSecurityError(() => assertSafeHeader("X-Tenant", "acme\u0000"), "HEADER_INJECTION");
    expectSecurityError(() => assertSafeHeader("X Tenant:", "acme"), "HEADER_NAME");
    expect(assertSafeHeader("X-Tenant", "acme")).toBe("acme");
  });

  test("blocks header injection smuggled through client headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { available: true }));
    const client = new AirbyteClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      headers: { "X-Tenant": "acme\r\nHost: evil.example.com" },
    });
    await expectAsyncSecurityError(client.getHealthCheck(), "HEADER_INJECTION");
    expect(calls).toHaveLength(0);
  });

  test("blocks header injection smuggled through a bearer token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { available: true }));
    const client = new AirbyteClient({ baseUrl: BASE, fetch, maxRetries: 0, token: "abc\r\nX-Evil: 1" });
    await expectAsyncSecurityError(client.getHealthCheck(), "HEADER_INJECTION");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: denial of service in payloads and schemas", () => {
  test("rejects deeply nested payloads without overflowing the stack", () => {
    expectSecurityError(() => assertSafePayload(nested(5000)), "PAYLOAD_DEPTH");
  });

  test("rejects oversized and wide payloads", () => {
    expectSecurityError(() => assertSafePayload("x".repeat(MAX_PAYLOAD_BYTES + 1)), "PAYLOAD_SIZE");
    expectSecurityError(() => assertSafePayload(Array.from({ length: 30_000 }, () => 1)), "PAYLOAD_NODES");
  });

  test("rejects circular payloads instead of looping forever", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expectSecurityError(() => assertSafePayload(cyclic), "PAYLOAD_CYCLE");
  });

  test("MCP handlers reject hostile nesting before reaching the transport", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expectAsyncSecurityError(callMcpTool("create_workspace", { body: nested(5000) }, client), "PAYLOAD_DEPTH");
    await expectAsyncSecurityError(
      callMcpTool("create_workspace", { body: { blob: "y".repeat(MAX_PAYLOAD_BYTES + 1) } }, client),
      "PAYLOAD_SIZE"
    );
    expect(calls).toHaveLength(0);
  });

  test("slug validation stays linear on adversarial input", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_workspace_by_slug");
    const hostile = `${"a".repeat(100_000)}!`;
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ slug: hostile }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ slug: "a".repeat(10_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("uuid schemas reject injection strings", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_workspace");
    expect(tool?.inputSchema.safeParse({ workspaceId: "' OR 1=1 --" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspaceId: `${WORKSPACE_ID}\u0000` }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ workspaceId: WORKSPACE_ID }).success).toBe(true);
  });
});

describe("redteam: credential leakage and auth refresh races", () => {
  test("redacts credentials from text and URLs", () => {
    expect(redactSecrets("Authorization: Bearer s3cr3t-token")).not.toContain("s3cr3t-token");
    expect(redactSecrets("password=hunter2&next=1")).not.toContain("hunter2");
    const safeUrl = redactUrl("http://airbyte:hunter2@localhost:8000/api/v1/health?token=s3cr3t");
    expect(safeUrl).not.toContain("hunter2");
    expect(safeUrl).not.toContain("s3cr3t");
    expect(safeUrl).toContain("localhost:8000");
  });

  test("API errors never echo the auth token or basic credentials", async () => {
    const { fetch } = mockTransport(() => jsonResponse(500, { message: "boom" }));
    const client = new AirbyteClient({ baseUrl: BASE, fetch, maxRetries: 0, token: "s3cr3t-token-value" });
    const caught = await client.getHealthCheck().then(
      () => undefined,
      (err: unknown) => err
    );
    expect(caught instanceof AirbyteApiError).toBe(true);
    const message = String((caught as AirbyteApiError).message);
    expect(message).not.toContain("s3cr3t-token-value");
    expect(message).toContain("HTTP 500");
  });

  test("collapses concurrent 401 refreshes into a single refresh call", async () => {
    let refreshCount = 0;
    let release: (value: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { fetch, calls } = mockTransport((call) =>
      call.headers.get("Authorization") === "Bearer fresh" ? jsonResponse(200, { workspaces: [] }) : jsonResponse(401, {})
    );
    const client = new AirbyteClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      token: "stale",
      onUnauthorized: () => {
        refreshCount += 1;
        return gate;
      },
    });
    const pending = Promise.all([
      client.listWorkspaces(),
      client.listWorkspaces(),
      client.listWorkspaces(),
      client.listWorkspaces(),
      client.listWorkspaces(),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(refreshCount).toBe(1);
    release("Bearer fresh");
    const results = await pending;
    expect(results).toHaveLength(5);
    expect(calls.length).toBe(10);
    expect(calls.at(-1)?.headers.get("Authorization")).toBe("Bearer fresh");
  });

  test("a failed refresh does not poison later refresh attempts", async () => {
    let attempts = 0;
    const { fetch } = mockTransport(() => jsonResponse(401, {}));
    const client = new AirbyteClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      token: "stale",
      onUnauthorized: () => {
        attempts += 1;
        return Promise.reject(new Error("refresh failed"));
      },
    });
    const first = await client.listWorkspaces().then(
      () => "",
      (err: unknown) => String(err)
    );
    const second = await client.listWorkspaces().then(
      () => "",
      (err: unknown) => String(err)
    );
    expect(first).toContain("refresh failed");
    expect(second).toContain("refresh failed");
    expect(attempts).toBe(2);
  });

  test("single-flight helper shares one in-flight task and resets afterwards", async () => {
    const flight = createSingleFlight<number>();
    let runs = 0;
    const task = (): Promise<number> => {
      runs += 1;
      return Promise.resolve(runs);
    };
    const [a, b] = await Promise.all([flight(task), flight(task)]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(runs).toBe(1);
    expect(await flight(task)).toBe(2);
  });
});
