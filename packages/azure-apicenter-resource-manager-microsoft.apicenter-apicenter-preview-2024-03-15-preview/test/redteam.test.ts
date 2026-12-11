import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  fillPath,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import type { Workspace } from "../src/types";

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "svc-orchid",
  workspaceName: "ws-default",
};

const okFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

interface Recorded {
  readonly url: string;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push({ url: String(input) });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function tool(name: string): (typeof MCP_TOOLS)[number] {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

describe("red team: SSRF and origin override", () => {
  test("blocks protocol-relative, absolute and dot-segment paths", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("Protocol-relative");
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow("Absolute URL");
    expect(() => client.buildUrl("/providers/../../../etc/passwd")).toThrow("Path traversal");
    expect(() => client.buildUrl("/providers/Microsoft.ApiCenter/operations?x=1")).toThrow(
      "Query and fragment separators"
    );
    const hostileQuery = JSON.parse('{"__proto__":"polluted"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.ApiCenter/operations", hostileQuery)).toThrow(
      "Unsafe query parameter name"
    );
  });

  test("keeps every request on the configured origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.apis.get({ ...SCOPE, apiName: "../../evil.example.com" });
    await client.apis.get({ ...SCOPE, apiName: "//evil.example.com" });
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });
});

describe("red team: path traversal", () => {
  test("rejects pure dot segments and control characters", () => {
    expect(() => fillPath("/apis/{apiName}", { apiName: ".." })).toThrow("Path traversal");
    expect(() => fillPath("/apis/{apiName}", { apiName: "a\nb" })).toThrow("control character");
    expect(() => fillPath("/apis/{apiName}", { apiName: "a\\b" })).toThrow("path separator");
    expect(() => fillPath("/apis/{apiName}", { apiName: "a".repeat(2_000) })).toThrow("too long");
  });

  test("confines encoded traversal to a single path segment", () => {
    const encoded = fillPath("/apis/{apiName}", { apiName: "../../admin" });
    expect(encoded).toContain("%2F");
    const segments = encoded.split("/");
    expect(segments.includes("..")).toBe(false);
    expect(new URL(`https://management.azure.com${encoded}`).pathname).toBe(encoded);
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in request bodies", async () => {
    const client = new OrchidClient({ fetch: okFetch, maxRetries: 0 });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(
      client.workspaces.createOrUpdate(SCOPE, protoBody as unknown as Workspace)
    ).rejects.toThrow("Unsafe object key");
    const constructorBody = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}');
    await expect(
      client.workspaces.createOrUpdate(SCOPE, constructorBody as unknown as Workspace)
    ).rejects.toThrow("Unsafe object key");
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
    const spread: Record<string, unknown> = { ...protoBody };
    expect(spread["polluted"]).toBeUndefined();
  });

  test("rejects prototype keys in MCP tool input", () => {
    const create = tool("workspaces_create_or_update");
    const hostile = JSON.parse(
      `{"subscriptionId":"s","resourceGroupName":"r","serviceName":"v","workspaceName":"w","body":{"__proto__":{"polluted":true}}}`
    );
    expect(create.inputSchema.safeParse(hostile).success).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in configured header names and values", async () => {
    const badName = new OrchidClient({
      fetch: okFetch,
      maxRetries: 0,
      headers: JSON.parse('{"X-Evil\\r\\nInjected":"1"}') as Record<string, string>,
    });
    await expect(badName.operations.list()).rejects.toThrow("Invalid header name");
    const badValue = new OrchidClient({
      fetch: okFetch,
      maxRetries: 0,
      headers: { "X-Trace": "value\r\nX-Injected: 1" },
    });
    await expect(badValue.operations.list()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF in the bearer token and in If-Match", async () => {
    const badToken = new OrchidClient({
      fetch: okFetch,
      maxRetries: 0,
      accessToken: "token-value\nX-Injected: 1",
    });
    await expect(badToken.operations.list()).rejects.toThrow("Invalid CRLF sequence");
    const badEtag = new OrchidClient({ fetch: okFetch, maxRetries: 0 });
    await expect(
      badEtag.workspaces.get({ ...SCOPE, ifMatch: "etag\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("rejects oversized path parameters and filters before matching", () => {
    const get = tool("services_get");
    const base = {
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
    };
    expect(get.inputSchema.safeParse({ ...base, serviceName: "a".repeat(5_000) }).success).toBe(
      false
    );
    const list = tool("workspaces_list");
    const started = Date.now();
    const hostileFilter = "(".repeat(4_000) + ")".repeat(4_000);
    expect(list.inputSchema.safeParse({ ...SCOPE, filter: hostileFilter }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
    const controlFilter = tool("workspaces_list");
    expect(controlFilter.inputSchema.safeParse({ ...SCOPE, filter: "a\u0000b" }).success).toBe(
      false
    );
  });

  test("rejects deeply nested and circular bodies", async () => {
    let deep: unknown = "leaf";
    for (let level = 0; level < 40; level += 1) {
      deep = { nested: deep };
    }
    const create = tool("workspaces_create_or_update");
    expect(
      create.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        serviceName: "v",
        workspaceName: "w",
        body: deep,
      }).success
    ).toBe(false);

    const cyclic: Record<string, unknown> = { title: "loop" };
    cyclic["self"] = cyclic;
    const client = new OrchidClient({ fetch: okFetch, maxRetries: 0 });
    await expect(
      client.workspaces.createOrUpdate(SCOPE, cyclic as unknown as Workspace)
    ).rejects.toThrow("circular reference");
  });
});

describe("red team: token leakage and refresh races", () => {
  const TOKEN = "secret-bearer-token-value";

  test("never echoes the bearer token in error messages", async () => {
    const leaking: FetchLike = async () => {
      throw new Error(`socket failure while sending ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: leaking, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operations.list().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("shares one in-flight refresh between concurrent callers", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: okFetch,
      accessToken: "old-token-value",
      refreshAccessToken: async () => {
        refreshes += 1;
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5);
        });
        return "new-token-value";
      },
    });
    const tokens = await Promise.all([
      client.refreshToken(),
      client.refreshToken(),
      client.refreshToken(),
      client.refreshToken(),
    ]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("new-token-value");
  });

  test("scrubs the token from a failed refresh", async () => {
    const client = new OrchidClient({
      fetch: okFetch,
      accessToken: TOKEN,
      refreshAccessToken: async () => {
        throw new Error(`refresh rejected for ${TOKEN}`);
      },
    });
    const error = await client.refreshToken().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
  });
});
