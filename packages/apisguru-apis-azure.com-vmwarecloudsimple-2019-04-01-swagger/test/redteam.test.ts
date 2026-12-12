import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type VirtualMachine } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertSafePayload, isDangerousKey, redactSecret, safeRecord, safeSegment } from "../src/sanitize";
import { createSingleFlightToken } from "../src/singleflight";

const VM_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", virtualMachineName: "vm-1" };

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function nested(depth: number): unknown {
  let value: unknown = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("SSRF and origin override", () => {
  test("rejects a base URL carrying embedded credentials", () => {
    const client = new OrchidClient({ baseUrl: "http://user:secret@127.0.0.1:9" });
    expect(() => client.buildUrl("/providers/Microsoft.VMwareCloudSimple/operations")).toThrow(
      "URL credentials are not allowed"
    );
  });

  test("keeps the configured origin even for protocol-relative path input", () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:9" });
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe("http://127.0.0.1:9");
    expect(url.host).toBe("127.0.0.1:9");
    expect(url.pathname.startsWith("//evil.example")).toBe(true);
  });
});

describe("path traversal in path parameters", () => {
  test("rejects dot segments, encoded dots and encoded slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const hostile of ["../../subscriptions/other", "..%2f..%2fsecrets", "%2e%2e%2fadmin", "a\\b", "vm-1/../../x"]) {
      await expect(client.virtualMachinesGet({ ...VM_PARAMS, virtualMachineName: hostile })).rejects.toThrow(
        "traversal or separator rejected"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("still encodes legitimate values with spaces and dots", () => {
    expect(safeSegment("vm-1.prod", "virtualMachineName")).toBe("vm-1.prod");
    expect(safeSegment("my vm", "virtualMachineName")).toBe("my%20vm");
    expect(() => safeSegment("vm\r\nX-Evil: 1", "virtualMachineName")).toThrow("Invalid CRLF sequence");
    expect(() => safeSegment("x".repeat(2000), "virtualMachineName")).toThrow("too long");
  });
});

describe("prototype pollution", () => {
  test("rejects __proto__ and constructor keys inside request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm-1" }));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as VirtualMachine;
    await expect(client.virtualMachinesCreateOrUpdate({ ...VM_PARAMS, body: polluted })).rejects.toThrow(
      "forbidden key __proto__"
    );
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown as VirtualMachine;
    await expect(client.virtualMachinesCreateOrUpdate({ ...VM_PARAMS, body: constructorPayload })).rejects.toThrow(
      "forbidden key constructor"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("safeRecord drops polluting keys without touching the global prototype", () => {
    const source = JSON.parse('{"__proto__":{"polluted":true},"keep":"yes"}') as Record<string, unknown>;
    const clean = safeRecord(source);
    expect(Object.keys(clean)).toEqual(["keep"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isDangerousKey("prototype")).toBe(true);
    expect(isDangerousKey("name")).toBe(false);
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in the bearer token and in custom headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new OrchidClient({ fetch, headers: { "X-Trace": "ok\nX-Evil: 1" } });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const refererClient = new OrchidClient({ fetch });
    await expect(
      refererClient.operationsGet({
        subscriptionId: "sub",
        regionId: "westus2",
        operationId: "op-1",
        referer: "https://management.azure.com/\r\nX-Evil: 1",
      })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("oversized and deeply nested payloads", () => {
  test("rejects deeply nested bodies before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm-1" }));
    const client = new OrchidClient({ fetch });
    const deep = nested(500) as unknown as VirtualMachine;
    await expect(client.virtualMachinesCreateOrUpdate({ ...VM_PARAMS, body: deep })).rejects.toThrow("nesting too deep");
    expect(calls).toHaveLength(0);
    expect(() => assertSafePayload(nested(3))).not.toThrow();
  });

  test("rejects oversized strings and non-finite numbers", () => {
    expect(() => assertSafePayload({ blob: "x".repeat(70_000) })).toThrow("string too long");
    expect(() => assertSafePayload({ n: Number.POSITIVE_INFINITY })).toThrow("non-finite number");
  });

  test("MCP schemas refuse polluting keys and deep payloads without hanging", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const polluted = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"rg","virtualMachineName":"vm","__proto__":{"x":1}}'
    ) as Record<string, unknown>;
    const rejected = await server.callTool("virtual_machines_get", polluted);
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0]?.text).toContain("Invalid input");
    const deep = await server.callTool("virtual_machines_create_or_update", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualMachineName: "vm",
      body: nested(500),
    });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("nesting too deep");
  });
});

describe("token leakage and OAuth refresh races", () => {
  test("redacts tokens from error messages and bodies", async () => {
    const secret = "sk-live-SECRET-123";
    const { fetch } = mockFetch(() =>
      json({ error: { message: `Invalid Bearer ${secret}`, access_token: secret } }, 401)
    );
    const client = new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      const serialized = JSON.stringify(error.body);
      expect(serialized).not.toContain(secret);
      expect(serialized).toContain("[redacted]");
    }
    expect(redactSecret(`token ${secret}`)).not.toContain(secret);
  });

  test("MCP error text never echoes the bearer token", async () => {
    const secret = "sk-live-SECRET-456";
    const server = createMcpServer(
      new OrchidClient({
        fetch: mockFetch(() => json({ error: { message: `Bearer ${secret} expired` } }, 401)).fetch,
        accessToken: secret,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content.map((entry) => entry.text).join(" ");
    expect(text).not.toContain(secret);
    expect(text.startsWith("401:")).toBe(true);
  });

  test("a concurrent burst performs exactly one refresh and never caches a rejection", async () => {
    let exchanges = 0;
    const tokens = createSingleFlightToken(async () => {
      exchanges += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (exchanges === 1) {
        throw new Error("token endpoint refused");
      }
      return "token-ok";
    });
    const failures = await Promise.all(
      Array.from({ length: 20 }, () => tokens.get().catch((err: unknown) => (err instanceof Error ? err.message : "")))
    );
    expect(new Set(failures)).toEqual(new Set(["token endpoint refused"]));
    expect(exchanges).toBe(1);
    expect(tokens.current()).toBeUndefined();
    expect(await tokens.get()).toBe("token-ok");
    expect(tokens.refreshCount()).toBe(2);
  });
});
