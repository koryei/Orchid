import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { SingleFlightTokenRefresher, createRefreshingFetch } from "../src/auth";
import { createMcpServer } from "../src/mcp";
import { assertJsonDepth, redactSecrets, sanitizeJsonPayload, sanitizePathParam } from "../src/guard";
import { ACCOUNT_PARAMS, ACCOUNT_RESOURCE, ENV_PARAMS, LAB_PARAMS, SUB_ID } from "./fixtures";
import { json, sleepMs, statefulFetch } from "./chaos";

const TOKEN = "super-secret-bearer-value";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("a base URL with embedded credentials is refused", () => {
    const client = new OrchidClient({ baseUrl: "https://attacker.test@management.azure.com" });
    expect(() => client.buildUrl("/providers/Microsoft.LabServices/operations")).toThrow(
      "Credentials in base URL are not allowed"
    );
  });

  test("a protocol-relative path template cannot leave the origin", () => {
    const client = new OrchidClient();
    for (const template of ["//attacker.test/steal", "https://attacker.test/steal", "/a/../b", "\\\\attacker"]) {
      expect(() => client.buildUrl(template)).toThrow();
    }
  });

  test("an origin-bearing path parameter is refused instead of redirecting the request", () => {
    const client = new OrchidClient();
    for (const attack of ["https://attacker.test", "//attacker.test", "attacker.test/steal"]) {
      expect(() =>
        client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts", {
          subscriptionId: attack,
        })
      ).toThrow("Unsafe path parameter");
    }
    const safe = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts", {
      subscriptionId: "attacker.test@evil",
    });
    expect(safe.origin).toBe("https://management.azure.com");
    expect(safe.pathname).toContain("attacker.test%40evil");
  });

  test("a non-http base URL is refused before any request is made", () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd", fetch: fetchImpl });
    expect(() => client.buildUrl("/providers/Microsoft.LabServices/operations")).toThrow("Unsupported protocol");
    expect(calls).toBe(0);
  });
});

describe("redteam: path traversal", () => {
  test("raw and encoded traversal is refused", () => {
    const attacks = ["../escape", "..%2fescape", "a/b", "a\\b", "..", "/etc/passwd", "a\u0000b", "", ".hidden"];
    for (const attack of attacks) {
      expect(() => sanitizePathParam(attack)).toThrow();
    }
  });

  test("a traversal attempt never reaches fetch", async () => {
    const { fetch, calls } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const client = new OrchidClient({ fetch });
    await expect(
      client.labAccountsGet({ ...ACCOUNT_PARAMS, labAccountName: "../../other/rg" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("an encoded traversal segment is double encoded, never decoded", () => {
    const encoded = sanitizePathParam("%2e%2e%2fescape");
    expect(encoded).toBe("%252e%252e%252fescape");
    expect(decodeURIComponent(encoded)).not.toBe("../escape");
  });

  test("an oversized path parameter is refused", () => {
    expect(() => sanitizePathParam("a".repeat(513))).toThrow("Path parameter too long");
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON.parse payloads cannot pollute Object.prototype through the SDK", async () => {
    const { fetch } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const client = new OrchidClient({ fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await client.labAccountsUpdate(ACCOUNT_PARAMS, { properties: payload });
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are neutralised", () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    const sanitized = sanitizeJsonPayload(payload) as Record<string, unknown>;
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(sanitized)).toBeNull();
  });

  test("the MCP server rejects polluted query keys", async () => {
    const { fetch, calls } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const result = await server.callTool("lab_accounts_get", { ...ACCOUNT_PARAMS, ...polluted });
    expect(result.isError).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.searchParams.get("__proto__")).toBeNull();
  });

  test("a polluted tool name does not resolve to a tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: statefulFetch(() => json({})).fetch }));
    const result = await server.callTool("__proto__", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header is refused before fetch", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const client = new OrchidClient({ fetch: fetchImpl, headers: { "X-Test": "a\r\nX-Injected: 1" } });
    await expect(client.providerOperationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toBe(0);
  });

  test("CRLF in an access token is refused before fetch", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: `abc\r\nX-Injected: 1` });
    await expect(client.providerOperationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toBe(0);
  });

  test("a NUL byte in a header value is refused", () => {
    const client = new OrchidClient({ headers: { "X-Test": "a\u0000b" } });
    return expect(client.providerOperationsList()).rejects.toThrow("Invalid control character in header value");
  });

  test("CRLF in query values is encoded, never emitted raw", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts",
      { subscriptionId: SUB_ID },
      { $filter: "a\r\nX-Injected: 1" }
    );
    expect(url.toString()).not.toContain("\r");
    expect(url.toString()).not.toContain("\n");
    expect(url.searchParams.get("$filter")).toBe("a\r\nX-Injected: 1");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested JSON bodies are refused before dispatch", async () => {
    let deepest: unknown = { leaf: true };
    for (let index = 0; index < 200; index += 1) {
      deepest = { child: deepest };
    }
    const { fetch, calls } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const client = new OrchidClient({ fetch });
    await expect(
      client.labAccountsUpdate(ACCOUNT_PARAMS, deepest as { properties?: Record<string, unknown> })
    ).rejects.toThrow("JSON payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("an oversized deep response body is refused without a stack overflow", () => {
    let nested: unknown = 1;
    for (let index = 0; index < 5_000; index += 1) {
      nested = { next: nested };
    }
    expect(() => assertJsonDepth(nested)).toThrow("JSON payload nesting too deep");
  });

  test("a huge MCP $filter is rejected by the bounded schema", async () => {
    const { fetch, calls } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("lab_accounts_get", {
      ...ACCOUNT_PARAMS,
      $filter: "(".repeat(20_000),
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a hostile apiVersion cannot inject a query parameter", async () => {
    const { fetch, calls } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("lab_accounts_get", {
      ...ACCOUNT_PARAMS,
      apiVersion: "2018-10-15&admin=true",
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("network errors never echo the access token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connection reset while sending Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.providerOperationsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[redacted]");
  });

  test("a failing token exchange never leaks the previous token", async () => {
    let attempts = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          return TOKEN;
        }
        throw new Error(`refresh rejected for ${TOKEN}`);
      },
      ttlMs: 0,
    });
    expect(await tokens.getToken()).toBe(TOKEN);
    const error = await tokens.getToken().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(TOKEN);
    expect(attempts).toBe(2);
  });

  test("concurrent 401s rotate the token exactly once and never expose it", async () => {
    let exchanges = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => {
        exchanges += 1;
        await sleepMs(5);
        return `rotated-${exchanges}`;
      },
    });
    const seen: string[] = [];
    const baseFetch: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return auth === "Bearer rotated-1" ? jsonResponse(ACCOUNT_RESOURCE) : jsonResponse({ error: {} }, 401);
    };
    const client = new OrchidClient({ fetch: createRefreshingFetch(baseFetch, tokens), maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.labAccountsGet(ACCOUNT_PARAMS)));
    expect(results.every((entry) => entry.id === ACCOUNT_RESOURCE.id)).toBe(true);
    expect(exchanges).toBe(1);
    expect(new Set(seen.filter((value) => value.startsWith("Bearer rotated")))).toEqual(new Set(["Bearer rotated-1"]));
  });

  test("a CRLF-bearing refreshed token is refused instead of injected", async () => {
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => "evil\r\nX-Injected: 1",
    });
    const baseFetch: FetchLike = async () => jsonResponse({ error: {} }, 401);
    const refreshing = createRefreshingFetch(baseFetch, tokens);
    await expect(refreshing("https://management.azure.com/x")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("redactSecrets removes bearer tokens and explicit secrets", () => {
    const message = redactSecrets(`failed with Bearer ${TOKEN} and password hunter2`, [TOKEN, "hunter2"]);
    expect(message).not.toContain(TOKEN);
    expect(message).not.toContain("hunter2");
  });

  test("environment reset password bodies are never echoed in a tool result", async () => {
    const { fetch } = statefulFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("environments_reset_password", {
      ...ENV_PARAMS,
      body: { environmentId: "env", password: "p@ssw0rd-secret", username: "u" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("p@ssw0rd-secret");
    expect(result.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("lab scoped params stay intact under the hostile suite", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: SUB_ID,
      resourceGroupName: "rg",
    });
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/resourceGroups/rg`);
    expect(LAB_PARAMS.labName).toBe("testlab");
  });
});
