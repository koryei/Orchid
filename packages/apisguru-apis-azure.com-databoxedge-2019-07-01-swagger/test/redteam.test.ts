/**
 * Hostile input regression suite: every attack below must be refused or
 * neutralised by the SDK client, the MCP schemas or the tool handlers.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MAX_TEXT } from "../src/security";
import { DEVICE_SCOPE, NAMED_SCOPE, json, mockFetch } from "./tmp-fragment";

async function caught(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the call to be rejected");
}

describe("redteam: SSRF and origin override", () => {
  test("rejects origin overrides, protocol smuggling and embedded credentials", () => {
    const base = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const path of ["//evil.example/steal", "///evil.example", "/a/../../b", "/a/./b"]) {
      expect(() => base.buildUrl(path)).toThrow("URL origin mismatch");
    }
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "not a url" }).buildUrl("/x")).toThrow("Invalid base URL");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded dot segments and encoded backslashes in path parameters", () => {
    const client = createClient();
    const template = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
    for (const value of ["..", ".", "%2e%2e", "%2E%2E", "a/../../b", "..%2f..%2fadmin", "..%5c..%5cwin", "a\\b"]) {
      expect(() => client.fill(template, { subscriptionId: value, resourceGroupName: "rg" })).toThrow(
        "Unsafe path parameter"
      );
    }
    expect(() => client.fill(template, { subscriptionId: "sub?x=1", resourceGroupName: "rg" })).toThrow(
      "Unsafe path parameter"
    );
    expect(client.fill(template, { subscriptionId: "sub-1", resourceGroupName: "rg one" })).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one"
    );
    expect(client.fill("/x/{name}", { name: "/etc/passwd" })).toBe("/x/%2Fetc%2Fpasswd");
  });

  test("refuses traversal before a request is issued", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const error = await caught(client.call("Shares_Get", { ...NAMED_SCOPE, name: "..%2f..%2fsecrets" }));
    expect(error.message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ payloads and leaves Object.prototype untouched", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const payload: Record<string, unknown> = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    const error = await caught(client.call("Shares_CreateOrUpdate", { ...NAMED_SCOPE, body: payload }));
    expect(error.message).toContain("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects pollution keys nested in a body and sends a clean body unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const dirty: Record<string, unknown> = JSON.parse('{"properties":{"constructor":{"prototype":1},"keep":2}}');
    const clean: Record<string, unknown> = JSON.parse('{"properties":{"keep":2}}');
    const error = await caught(client.call("Shares_CreateOrUpdate", { ...NAMED_SCOPE, body: dirty }));
    expect(error.message).toContain("Prototype pollution key rejected");
    await client.call("Shares_CreateOrUpdate", { ...NAMED_SCOPE, body: clean });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(clean);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers, header names and the bearer token", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } }).call("Operations_List")
    ).rejects.toThrow("CRLF");
    await expect(
      new OrchidClient({ fetch, headers: { "X-Test\r\nX-Injected": "1" } }).call("Operations_List")
    ).rejects.toThrow("CRLF");
    await expect(
      new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" }).call("Operations_List")
    ).rejects.toThrow("CRLF");
  });

  test("rejects control characters in query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const error = await caught(
      new OrchidClient({ fetch }).call("Operations_List", { apiVersion: "2019-07-01\u0000extra" })
    );
    expect(error.message).toContain("Invalid query parameter value");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: oversized and deeply nested payloads", () => {
  test("refuses payloads nested deeper than the limit", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const deep: unknown = JSON.parse("[".repeat(200) + "]".repeat(200));
    const error = await caught(
      new OrchidClient({ fetch }).call("Shares_CreateOrUpdate", { ...NAMED_SCOPE, body: deep })
    );
    expect(error.message).toContain("nesting is too deep");
    expect(calls).toHaveLength(0);
  });

  test("Zod schemas bound string length so a ReDoS-shaped input fails fast", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "shares_get");
    if (!tool) {
      throw new Error("shares_get tool missing");
    }
    const oversized = "a".repeat(MAX_TEXT + 1);
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ ...NAMED_SCOPE, name: oversized }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...NAMED_SCOPE, apiVersion: "-".repeat(100_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and concurrent refresh", () => {
  test("error messages never echo the bearer token", async () => {
    const token = "super-secret-token-value";
    const failing = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const error = await caught(new OrchidClient({ fetch: failing.fetch, accessToken: token }).call("Operations_List"));
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).not.toContain(token);

    const throwing = mockFetch(() => {
      throw new Error(`upstream refused Bearer ${token}`);
    });
    const thrown = await caught(
      new OrchidClient({ fetch: throwing.fetch, accessToken: token, maxRetries: 0 }).call("Operations_List")
    );
    expect(thrown.message).not.toContain(token);

    const server = createMcpServer(new OrchidClient({ fetch: throwing.fetch, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("concurrent calls keep their own token (no cross-request leakage)", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tokens = ["token-a", "token-b", "token-c", "token-d", "token-e", "token-f"];
    const clients = tokens.map((accessToken) => new OrchidClient({ fetch, accessToken }));
    await Promise.all(clients.map((client) => client.call("Operations_List")));
    const seen = calls.map((call) => call.headers.get("Authorization"));
    expect(seen.sort()).toEqual(tokens.map((token) => `Bearer ${token}`).sort());
    for (const call of calls) {
      expect(call.url).not.toContain("token-");
      expect(call.body).toBeNull();
    }
  });

  test("a shared refresh lock issues exactly one token refresh for many waiters", async () => {
    let refreshes = 0;
    let current: string | undefined;
    let pending: Promise<string> | undefined;
    const refresh = (): Promise<string> => {
      if (current !== undefined) {
        return Promise.resolve(current);
      }
      pending ??= new Promise<string>((resolve) => {
        refreshes += 1;
        setTimeout(() => {
          current = "fresh-token";
          pending = undefined;
          resolve(current);
        }, 1);
      });
      return pending;
    };
    const results = await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["fresh-token"]));
    expect(await refresh()).toBe("fresh-token");
  });

  test("tool handlers only accept the declared schema keys", () => {
    const tool = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch })).find(
      (entry) => entry.name === "devices_get"
    );
    if (!tool) {
      throw new Error("devices_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...DEVICE_SCOPE, extra: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse(DEVICE_SCOPE).success).toBe(true);
  });
});
