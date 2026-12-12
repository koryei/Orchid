import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createAuthenticatedFetch } from "../src/auth";
import { createMcpServer } from "../src/mcp";

const TOKEN = "secret-token-value-123";

function noFetch(): FetchLike {
  return () => Promise.resolve(new Response(JSON.stringify({ value: [] }), { status: 200 }));
}

function client(options: { baseUrl?: string; headers?: Record<string, string>; accessToken?: string } = {}): OrchidClient {
  return new OrchidClient({ fetch: noFetch(), ...options });
}

const GROUP_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", sqlVirtualMachineGroupName: "group" };
const VM_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", sqlVirtualMachineName: "vm" };
const OPS = "/providers/Microsoft.SqlVirtualMachine/operations";

function started(): number {
  return performance.now();
}

describe("red-team: SSRF and origin override", () => {
  test("a base URL with embedded credentials is refused", () => {
    expect(() => client({ baseUrl: "https://management.azure.com@evil.example" })).toThrow(
      "Credentials are not allowed in the base URL"
    );
    expect(() => client({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Credentials are not allowed in the base URL"
    );
  });

  test("non-http protocols and remote plain-text origins are refused", () => {
    expect(() => client({ baseUrl: "ftp://example.test" }).buildUrl(OPS)).toThrow("Unsupported protocol");
    expect(() => client({ baseUrl: "javascript:alert(1)" }).buildUrl(OPS)).toThrow("Unsupported protocol");
    expect(() => client({ baseUrl: "http://evil.example" })).toThrow("Plain HTTP is only allowed for loopback hosts");
    expect(() => client({ baseUrl: "http://127.0.0.1:8080" })).not.toThrow();
  });

  test("path override attempts cannot leave the configured origin", () => {
    const sdk = client();
    expect(() => sdk.buildUrl("//evil.example/steal")).toThrow("Path traversal in endpoint path");
    expect(() => sdk.buildUrl("/\\evil.example/steal")).toThrow("Invalid character in endpoint path");
    expect(() => sdk.buildUrl("/providers/../..//evil.example")).toThrow();
    expect(sdk.buildUrl(OPS).origin).toBe("https://management.azure.com");
  });

  test("host-like path parameters are refused instead of being spliced into the path", async () => {
    await expect(
      client().sqlVirtualMachineGroupsGet({ ...GROUP_PARAMS, sqlVirtualMachineGroupName: "https://evil.example" })
    ).rejects.toThrow("Path separator in path parameter");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments are refused in every encoding", async () => {
    for (const attack of ["..", "../..", "%2e%2e", "%2E%2E%2F", "..%2f..", "..\\..", "%252e%252e%252f"]) {
      await expect(client().sqlVirtualMachinesGet({ ...VM_PARAMS, sqlVirtualMachineName: attack })).rejects.toThrow();
    }
  });

  test("overlong path parameters are refused", async () => {
    await expect(
      client().sqlVirtualMachinesGet({ ...VM_PARAMS, sqlVirtualMachineName: "a".repeat(1000) })
    ).rejects.toThrow("Path parameter too long");
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ in a request body is refused and nothing is polluted", async () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(client().sqlVirtualMachinesUpdate(VM_PARAMS, payload)).rejects.toThrow('Unsafe key "__proto__"');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype chains are refused in nested bodies", async () => {
    const payload = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client().sqlVirtualMachineGroupsUpdate(GROUP_PARAMS, payload)).rejects.toThrow(
      'Unsafe key "constructor"'
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP server rejects polluting keys in its strict Zod schemas", async () => {
    const server = createMcpServer(client());
    const hostile = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg","sqlVirtualMachineName":"vm","__proto__":{"polluted":true}}'
    );
    const result = await server.callTool("sql_virtual_machines_get", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in custom headers is refused", async () => {
    await expect(client({ headers: { "X-Test": "value\r\nX-Injected: 1" } }).operationsList()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("invalid header names are refused", async () => {
    await expect(client({ headers: { "X Bad": "value" } }).operationsList()).rejects.toThrow("Invalid header name");
  });

  test("CRLF in the bearer token is refused before any request", async () => {
    await expect(client({ accessToken: `${TOKEN}\r\nX-Injected: 1` }).operationsList()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("CRLF in a query parameter is refused", async () => {
    await expect(client().sqlVirtualMachinesGet({ ...VM_PARAMS, expand: "a\r\nX-Injected: 1" })).rejects.toThrow(
      "Control character in query parameter"
    );
  });
});

describe("red-team: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested bodies are refused quickly", async () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const begin = started();
    await expect(client().sqlVirtualMachinesUpdate(VM_PARAMS, deep)).rejects.toThrow("Payload nested too deeply");
    expect(performance.now() - begin).toBeLessThan(2000);
  });

  test("oversized strings, arrays and cyclic bodies are refused", async () => {
    await expect(client().sqlVirtualMachinesUpdate(VM_PARAMS, { tags: { big: "x".repeat(20000) } })).rejects.toThrow(
      "String too long"
    );
    const wide = JSON.parse(`{"tags":{"many":${JSON.stringify(Array.from({ length: 6000 }, (_v, i) => String(i)))}}}`);
    await expect(client().sqlVirtualMachinesUpdate(VM_PARAMS, wide)).rejects.toThrow("Array too long");
    const cyclic: Record<string, unknown> = { tags: {} };
    cyclic.self = cyclic;
    await expect(client().sqlVirtualMachinesUpdate(VM_PARAMS, cyclic)).rejects.toThrow("Cyclic payload");
  });

  test("the MCP server refuses oversized strings instead of building a huge request", async () => {
    const server = createMcpServer(client());
    const expand = await server.callTool("sql_virtual_machines_get", { ...VM_PARAMS, expand: "x".repeat(10000) });
    expect(expand.isError).toBe(true);
    expect(expand.content[0]?.text).toContain("Query parameter too long");
    const name = await server.callTool("sql_virtual_machines_get", {
      ...VM_PARAMS,
      sqlVirtualMachineName: "y".repeat(500),
    });
    expect(name.isError).toBe(true);
    expect(name.content[0]?.text).toContain("Path parameter too long");
  });

  test("path parameters with control characters are refused", async () => {
    await expect(
      client().sqlVirtualMachinesGet({ ...VM_PARAMS, sqlVirtualMachineName: "vm\u0000../x" })
    ).rejects.toThrow("Control character in path parameter");
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("a refresh failure never echoes the token", async () => {
    const auth = createAuthenticatedFetch({
      accessToken: TOKEN,
      fetch: () => Promise.resolve(new Response("unauthorized", { status: 401 })),
      refreshToken: () => Promise.reject(new Error(`identity rejected ${TOKEN}`)),
    });
    const error = await auth.fetch("https://api.test/a").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("a refresh that returns a CRLF token is refused", async () => {
    const auth = createAuthenticatedFetch({
      accessToken: TOKEN,
      fetch: () => Promise.resolve(new Response("unauthorized", { status: 401 })),
      refreshToken: () => Promise.resolve("fresh\r\nX-Injected: 1"),
    });
    const error = await auth.fetch("https://api.test/a").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Invalid CRLF sequence");
      expect(error.message).not.toContain("X-Injected");
    }
    expect(auth.token).toBe(TOKEN);
  });

  test("an empty refreshed token is refused and the old token is kept", async () => {
    const auth = createAuthenticatedFetch({
      accessToken: TOKEN,
      fetch: () => Promise.resolve(new Response("unauthorized", { status: 401 })),
      refreshToken: () => Promise.resolve(""),
    });
    const error = await auth.fetch("https://api.test/a").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(auth.token).toBe(TOKEN);
  });

  test("concurrent 401 bursts still share exactly one refresh", async () => {
    let calls = 0;
    let seen = 0;
    const auth = createAuthenticatedFetch({
      accessToken: TOKEN,
      fetch: () => {
        seen += 1;
        if (seen <= 3) {
          return Promise.resolve(new Response("unauthorized", { status: 401 }));
        }
        return Promise.resolve(new Response("{}", { status: 200 }));
      },
      refreshToken: () => {
        calls += 1;
        return new Promise((resolve) => {
          setTimeout(() => resolve(`fresh-${calls}`), 20);
        });
      },
    });
    const responses = await Promise.all([
      auth.fetch("https://api.test/a"),
      auth.fetch("https://api.test/b"),
      auth.fetch("https://api.test/c"),
    ]);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(calls).toBe(1);
    expect(auth.refreshCount).toBe(1);
  });
});
