import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { OAuthTokenManager } from "../src/oauth";

interface Recorded {
  readonly url: string;
  readonly headers: Headers;
}

function recorder(responder: () => Response): { fetch: typeof fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({ url: input instanceof Request ? input.url : String(input), headers: new Headers(init?.headers) });
    return responder();
  };
  return { fetch: impl as typeof fetch, calls };
}

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

const BASE = "https://netbox.example/api";

describe("redteam: SSRF and origin override", () => {
  test("a protocol-relative path cannot move the request off the configured origin", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe("https://netbox.example");
    expect(url.host).not.toBe("evil.example");
  });

  test("backslash and control-character path overrides are refused", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/\\evil.example/steal")).toThrow(/Illegal characters/);
    expect(() => client.buildUrl("/dcim/devices/ \r\nHost: evil")).toThrow(/Illegal characters/);
  });

  test("a non-http base URL or one with embedded credentials is refused", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow(/Unsupported protocol/);
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@netbox.example/api" })).toThrow(/credentials/);
  });
});

describe("redteam: path traversal", () => {
  test("raw and percent-encoded traversal segments are refused", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    for (const hostile of ["../admin/", "..%2fadmin", "%2e%2e%2fadmin", "a/../../b", "a\\..\\b", "x%00y"]) {
      expect(() => client.expandPath("/dcim/devices/{id}/", { id: hostile })).toThrow(/Illegal path parameter/);
    }
  });

  test("CRLF inside a path parameter is refused", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.expandPath("/dcim/devices/{id}/", { id: "1\r\nHost: evil" })).toThrow(/Illegal path parameter/);
  });

  test("a benign identifier still expands and is encoded", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(client.expandPath("/dcim/devices/{id}/", { id: "rack 1" })).toBe("/dcim/devices/rack%201/");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("custom headers with CRLF are rejected at construction", () => {
    expect(() => createClient({ baseUrl: BASE, headers: { "X-Test": "a\r\nHost: evil" } })).toThrow(/CRLF/);
  });

  test("a poisoned header name is rejected", () => {
    const headers = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => createClient({ baseUrl: BASE, headers })).toThrow(/Illegal header name/);
  });

  test("a token carrying CRLF is rejected", () => {
    expect(() => createClient({ baseUrl: BASE, token: "abc\r\nX-Injected: 1" })).toThrow(/Invalid token/);
  });

  test("query values with CRLF are refused before any request is sent", async () => {
    const { fetch, calls } = recorder(() => json({ ok: true }));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    const error = await client
      .request("GET", "/dcim/devices/", { query: { q: "ams\r\nX-Injected: 1" } })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/control character/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution and payload DoS", () => {
  test("__proto__ in a JSON body is refused and Object.prototype stays clean", async () => {
    const { fetch, calls } = recorder(() => json({ ok: true }));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const error = await client.request("POST", "/dcim/devices/", { body }).catch((e: unknown) => e);
    expect((error as Error).message).toMatch(/Prototype pollution/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("constructor.prototype in a nested body is refused", async () => {
    const { fetch } = recorder(() => json({ ok: true }));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    const body = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as Record<string, unknown>;
    await expect(client.request("POST", "/dcim/devices/", { body })).rejects.toThrow(/Prototype pollution/);
  });

  test("deeply nested and oversized payloads are refused", async () => {
    const { fetch } = recorder(() => json({ ok: true }));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = [deep];
    }
    await expect(
      client.request("POST", "/dcim/devices/", { body: deep as unknown as Record<string, unknown> })
    ).rejects.toThrow(/nested too deeply/);
    await expect(client.request("POST", "/dcim/devices/", { body: { name: "x".repeat(20_000) } })).rejects.toThrow(
      /string too long/
    );
  });
});

describe("redteam: ReDoS and schema abuse", () => {
  test("an oversized path parameter is rejected by the MCP schema in linear time", () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE }));
    const tool = server.tools.find((entry) => entry.path.includes("{id}"));
    expect(tool).toBeDefined();
    if (!tool) return;
    const started = Date.now();
    const result = tool.inputSchema.safeParse({ path: { id: "a".repeat(200_000) } });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("poisoned query keys and unknown fields are rejected by the MCP schema", () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE }));
    const tool = server.tools[0];
    expect(tool).toBeDefined();
    if (!tool) return;
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(tool.inputSchema.safeParse({ query }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("an oversized tool name is refused without being echoed", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE }));
    const result = await server.callTool("x".repeat(5_000), {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool");
  });
});

describe("redteam: credential leakage and OAuth race", () => {
  test("the bearer token never appears in an ApiError message", async () => {
    const token = "sekret-token-A1B2C3";
    const { fetch } = recorder(() => json({ detail: `bad credential ${token}` }, 401));
    const client = new OrchidClient({ baseUrl: BASE, token, fetch, maxRetries: 0 });
    const error = await client.request("GET", "/dcim/devices/").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const message = (error as Error).message;
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("MCP tool errors do not echo the bearer token", async () => {
    const token = "sekret-token-D4E5F6";
    const { fetch } = recorder(() => json({ detail: `rejected ${token}` }, 403));
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE, token, fetch, maxRetries: 0 }));
    const result = await server.callTool("get_dcim_devices_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(token);
  });

  test("concurrent OAuth callers share one refresh and a failure leaks no credential", async () => {
    const refreshToken = "refresh-sekret-789";
    let calls = 0;
    const fetchFn = async (): Promise<Response> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(`denied ${refreshToken}`, { status: 500 });
    };
    const manager = new OAuthTokenManager({
      tokenUrl: "https://auth.example/token",
      refreshToken,
      fetch: fetchFn,
    });
    const settled = await Promise.allSettled([manager.getToken(), manager.getToken(), manager.getToken()]);
    expect(calls).toBe(1);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    for (const entry of settled) {
      if (entry.status === "rejected") {
        expect(String(entry.reason)).not.toContain(refreshToken);
      }
    }
    expect(manager.peek()).toBeNull();
    expect(manager.busy).toBe(false);
  });

  test("a token endpoint with embedded credentials or control characters is refused", () => {
    expect(() => new OAuthTokenManager({ tokenUrl: "https://u:p@auth.example/token", refreshToken: "rt" })).toThrow(
      /credentials/
    );
    expect(
      () => new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt\r\nX: 1" })
    ).toThrow(/Invalid refresh token/);
  });
});
