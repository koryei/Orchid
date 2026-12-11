import { describe, expect, test } from "bun:test";
import {
  BackupManagementClient,
  createClient,
  type FetchLike,
  type ProtectedItem,
  type ResourceOf,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MAX_VALUE_LENGTH } from "../src/security";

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
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Await a promise that must reject and return its message. */
async function rejection(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

/** Run a synchronous call that must throw and return its message. */
function thrown(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

const vaultParams = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-backup",
  vaultName: "vault-1",
};

const containerParams = { ...vaultParams, fabricName: "Azure", containerName: "iaasvmcontainer;vm1" };
const itemParams = { ...containerParams, protectedItemName: "iaasvmprotecteditem;vm1" };

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: "value" };
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

describe("red team: SSRF and origin override", () => {
  test("rejects protocol-relative, traversal and absolute endpoint paths", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(thrown(() => client.buildUrl("//evil.example/steal"))).toContain("Invalid endpoint path");
    expect(thrown(() => client.buildUrl("https://evil.example/steal"))).toContain("Invalid endpoint path");
    expect(thrown(() => client.buildUrl("/a/../b"))).toContain("Invalid endpoint path");
    expect(thrown(() => client.buildUrl("/a\\b"))).toContain("Invalid endpoint path");
    expect(client.buildUrl("/backupPolicies").toString()).toBe("https://management.azure.com/backupPolicies");
  });

  test("rejects non-HTTP protocols and base URLs embedding credentials", () => {
    expect(thrown(() => createClient({ baseUrl: "ftp://management.azure.com" }))).toContain("Unsupported protocol");
    expect(thrown(() => createClient({ baseUrl: "file:///etc/passwd" }))).toContain("Unsupported protocol");
    expect(thrown(() => createClient({ baseUrl: "https://user:pass@management.azure.com" }))).toContain(
      "Base URL must not embed credentials"
    );
  });
});

describe("red team: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal segments", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    for (const hostile of ["..", ".", "%2e%2e", "%252e%252e", "..%2f..", "%2e%2e%2f"]) {
      const message = await rejection(client.protectionContainersGet({ ...containerParams, fabricName: hostile }));
      expect(message).toContain("Path traversal segment rejected");
    }
  });

  test("rejects encoded slashes and NUL bytes inside path parameters", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(await rejection(client.protectionContainersGet({ ...containerParams, containerName: "a%2fb" }))).toContain(
      "Path separator rejected"
    );
    expect(await rejection(client.protectionContainersGet({ ...containerParams, containerName: "a%5cb" }))).toContain(
      "Path separator rejected"
    );
    expect(
      await rejection(client.protectionContainersGet({ ...containerParams, containerName: "a\u0000b" }))
    ).toContain("Path traversal segment rejected");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}') as ResourceOf<ProtectedItem>;
    expect(await rejection(client.protectedItemsCreateOrUpdate(itemParams, protoBody))).toContain(
      "Forbidden key: __proto__"
    );
    const ctorBody = JSON.parse(
      '{"properties":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as ResourceOf<ProtectedItem>;
    expect(await rejection(client.protectedItemsCreateOrUpdate(itemParams, ctorBody))).toContain(
      "Forbidden key: constructor"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype keys smuggled into the query bag", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(thrown(() => client.buildUrl("/backupPolicies", JSON.parse('{"__proto__":"x"}')))).toContain(
      "Forbidden key: __proto__"
    );
    expect(thrown(() => client.buildUrl("/backupPolicies", JSON.parse('{"prototype":"x"}')))).toContain(
      "Forbidden key: prototype"
    );
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in custom header values and control characters in header names", async () => {
    const injected = createClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    expect(await rejection(injected.backupPoliciesList(vaultParams))).toContain("Invalid CRLF sequence");

    const badName = createClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "Bad Name": "value" },
    });
    expect(await rejection(badName.backupPoliciesList(vaultParams))).toContain("Invalid header name");

    const nulHeader = createClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "ok\u0000bad" },
    });
    expect(await rejection(nulHeader.backupPoliciesList(vaultParams))).toContain("Invalid CRLF sequence");
  });

  test("rejects a bearer token carrying CRLF", () => {
    expect(thrown(() => createClient({ token: "abc\r\nX-Injected: 1" }))).toContain("Invalid CRLF sequence");
    const clean = createClient({ token: "abc", fetch: mockFetch(() => json({})).fetch });
    expect(clean).toBeInstanceOf(BackupManagementClient);
  });
});

describe("red team: denial of service", () => {
  test("rejects oversized query values before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const message = await rejection(
      client.backupPoliciesList({ ...vaultParams, filter: "a".repeat(MAX_VALUE_LENGTH + 1) })
    );
    expect(message).toContain("Parameter too long");
    expect(calls).toHaveLength(0);
  });

  test("rejects deeply nested request payloads before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const deep = nested(64) as ResourceOf<ProtectedItem>;
    expect(await rejection(client.protectedItemsCreateOrUpdate(itemParams, deep))).toContain(
      "Payload nesting too deep"
    );
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject pathological, traversal and deeply nested inputs quickly", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));

    const started = performance.now();
    const huge = await server.callTool("backupPolicies_list", {
      ...vaultParams,
      filter: "a".repeat(200_000),
    });
    const elapsed = performance.now() - started;
    expect(huge.isError).toBe(true);
    expect(elapsed).toBeLessThan(1000);

    const traversal = await server.callTool("protectionContainers_get", {
      ...containerParams,
      fabricName: "%2e%2e",
    });
    expect(traversal.isError).toBe(true);

    const deep = await server.callTool("backupEngines_list", {
      ...vaultParams,
      extra: nested(64),
    });
    expect(deep.isError).toBe(true);

    const polluted = await server.callTool("backupPolicies_list", JSON.parse('{"__proto__":{}}'));
    expect(polluted.isError).toBe(true);
  });
});

describe("red team: auth leakage and OAuth refresh race", () => {
  test("redacts the bearer token from transport error messages", async () => {
    const secret = "super-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${secret}`);
    };
    const client = new BackupManagementClient({ fetch: failing, token: secret, maxRetries: 0 });
    const message = await rejection(client.backupPoliciesList(vaultParams));
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain(secret);
  });

  test("MCP tool results never echo the bearer token", async () => {
    const secret = "leak-me-token";
    const failing: FetchLike = async () => {
      throw new Error(`auth failed for ${secret}`);
    };
    const server = createMcpServer(new BackupManagementClient({ fetch: failing, token: secret, maxRetries: 0 }));
    const result = await server.callTool("backupPolicies_list", vaultParams);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });

  test("performs exactly one refresh for concurrent 401 responses", async () => {
    let refreshCalls = 0;
    const { fetch, calls } = mockFetch((_url, call) =>
      call <= 2 ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = new BackupManagementClient({
      fetch,
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });

    const results = await Promise.all([client.backupPoliciesList(vaultParams), client.backupEnginesList(vaultParams)]);

    expect(results).toHaveLength(2);
    expect(refreshCalls).toBe(1);
    expect(calls).toHaveLength(4);
    expect(calls[calls.length - 1]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("surfaces 401 as ApiError when no refresh callback is configured", async () => {
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new BackupManagementClient({ fetch, token: "stale-token", maxRetries: 2 });
    const message = await rejection(client.backupPoliciesList(vaultParams));
    expect(message).toContain("HTTP 401");
    expect(message).not.toContain("stale-token");
  });
});
