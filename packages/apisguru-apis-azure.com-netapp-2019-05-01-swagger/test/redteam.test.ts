import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type NetAppAccount, type QueryValue } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertSafeSegment, MAX_PAYLOAD_DEPTH } from "../src/security";

const SUB = "00000000-0000-0000-0000-000000000000";
const TOKEN = "rt-secret-bearer-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses scheme-relative, absolute and cross-origin request targets", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("single-rooted");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("single-rooted");
    const safe = client.buildUrl("/providers/Microsoft.NetApp/operations", { "api-version": "2019-05-01" });
    expect(safe.origin).toBe("https://management.azure.com");
    await expect(client.operationsList({ apiVersion: "2019-05-01\r\nHost: evil.example" })).rejects.toThrow(
      "Control characters"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses raw, encoded and double-encoded traversal segments before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { poolName: "pool", resourceGroupName: "rg", volumeName: "vol" };
    await expect(client.accountsGet({ accountName: "../../etc/passwd", resourceGroupName: "rg" })).rejects.toThrow(
      "Path separators"
    );
    await expect(client.poolsGet({ ...scope, accountName: "acc", poolName: "..%2f..%2fadmin" })).rejects.toThrow(
      "Path separators"
    );
    await expect(client.volumesGet({ ...scope, accountName: "acc", volumeName: "%2e%2e%2fsecret" })).rejects.toThrow(
      "Path separators"
    );
    await expect(
      client.snapshotsGet({ ...scope, accountName: "acc", snapshotName: "..%252f..%252fadmin" })
    ).rejects.toThrow("Path separators");
    await expect(
      client.snapshotsGet({ ...scope, accountName: "acc", snapshotName: "snap\r\nX-Injected: 1" })
    ).rejects.toThrow("Control characters");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype payloads without polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const protoPayload = JSON.parse(
      '{"location":"eastus","properties":{"__proto__":{"polluted":true}}}'
    ) as unknown as NetAppAccount;
    await expect(
      client.accountsCreateOrUpdate({ accountName: "acc", resourceGroupName: "rg", body: protoPayload })
    ).rejects.toThrow("Prototype-polluting key");
    const ctorPayload = JSON.parse(
      '{"location":"eastus","tags":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as NetAppAccount;
    await expect(
      client.accountsCreateOrUpdate({ accountName: "acc", resourceGroupName: "rg", body: ctorPayload })
    ).rejects.toThrow("Prototype-polluting key");
    const query = JSON.parse('{"__proto__":"x"}') as unknown as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations", query)).toThrow(
      "Invalid query parameter name"
    );
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject prototype-polluting tag keys", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    const tags = JSON.parse('{"__proto__":"x"}') as unknown as Record<string, string>;
    const result = await server.callTool("accounts_update", {
      accountName: "acc",
      resourceGroupName: "rg",
      body: { tags },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype-polluting key");
    expect(({} as Record<string, unknown>)["x"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in tokens, custom headers and malformed header names", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tokenClient = new OrchidClient({ fetch, subscriptionId: SUB, token: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new OrchidClient({
      fetch,
      headers: { "X-Evil": "a\r\nInjected: 1" },
      subscriptionId: SUB,
    });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const nameClient = new OrchidClient({ fetch, headers: { "Bad Header": "x" }, subscriptionId: SUB });
    await expect(nameClient.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses deeply nested, wide and oversized MCP bodies", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    const deep = await server.callTool("check_file_path_availability", {
      body: nested(MAX_PAYLOAD_DEPTH + 10),
      location: "eastus",
    });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("nested too deeply");
    const wide = await server.callTool("check_file_path_availability", {
      body: { items: Array.from({ length: 6000 }, (_value, index) => index) },
      location: "eastus",
    });
    expect(wide.isError).toBe(true);
    expect(wide.content[0]?.text).toContain("array is too long");
    const oversized = await server.callTool("accounts_get", {
      accountName: "a".repeat(5000),
      resourceGroupName: "rg",
    });
    expect(oversized.isError).toBe(true);
    const longQuery = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() =>
      longQuery.buildUrl("/providers/Microsoft.NetApp/operations", { "api-version": "a".repeat(5000) })
    ).toThrow("too long");
  });

  test("repeated percent-decoding stays linear on hostile input", () => {
    const attack = `..${"%2f".repeat(40)}${"%2e".repeat(40)}`;
    const start = performance.now();
    for (let i = 0; i < 200; i += 1) {
      expect(() => assertSafeSegment("accountName", attack)).toThrow("Path separators");
    }
    expect(performance.now() - start < 1500).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never echoes the bearer token in client or MCP error messages", async () => {
    const leakingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Authorization: Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: leakingFetch, maxRetries: 0, subscriptionId: SUB, token: TOKEN });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message.includes(TOKEN) : true).toBe(false);

    const server = createMcpServer(client);
    const result = await server.callTool("pools_get", { accountName: "acc", poolName: "pool", resourceGroupName: "rg" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(TOKEN) ?? true).toBe(false);

    const { fetch } = mockFetch(() => json({ message: `bad token ${TOKEN}` }, 401));
    const apiClient = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB, token: TOKEN });
    const apiError = await apiClient.operationsList().catch((err: unknown) => err);
    expect(apiError instanceof Error ? apiError.message.includes(TOKEN) : true).toBe(false);
  });

  test("concurrent requests keep a single consistent token per client", async () => {
    const seen: string[] = [];
    const slowFetch: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      await new Promise((resolve) => setTimeout(resolve, 1));
      seen.push(auth);
      return json({ value: [] });
    };
    const first = new OrchidClient({ fetch: slowFetch, subscriptionId: SUB, token: "token-one" });
    const second = new OrchidClient({ fetch: slowFetch, subscriptionId: SUB, token: "token-two" });
    await Promise.all([
      ...Array.from({ length: 4 }, () => first.operationsList()),
      ...Array.from({ length: 4 }, () => second.operationsList()),
    ]);
    expect(seen).toHaveLength(8);
    expect(seen.filter((value) => value === "Bearer token-one")).toHaveLength(4);
    expect(seen.filter((value) => value === "Bearer token-two")).toHaveLength(4);
    expect(seen.every((value) => value === "Bearer token-one" || value === "Bearer token-two")).toBe(true);
  });
});
