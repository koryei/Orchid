import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GraphClient,
  createTokenProvider,
  redactSecrets,
  sanitizeJson,
  type FetchLike,
  type GroupCreateParameters,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, exceedsMaxDepth } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function requireTool(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`missing MCP tool ${name}`);
  }
  return tool;
}

const TENANT = "contoso.onmicrosoft.com";

describe("redteam: SSRF and origin override", () => {
  test("blocks embedded credentials and keeps every URL on the configured origin", () => {
    const withCredentials = new GraphClient({ baseUrl: "https://attacker:hunter2@graph.windows.net" });
    expect(() => withCredentials.buildUrl("/{tenantID}/users")).toThrow("Credentials in base URL");

    const client = new GraphClient({ tenantId: TENANT });
    const protocolRelative = client.buildUrl("//evil.example/steal");
    expect(protocolRelative.origin).toBe("https://graph.windows.net");
    expect(protocolRelative.host).toBe("graph.windows.net");

    const absoluteInPath = client.buildUrl("https://evil.example/steal");
    expect(absoluteInPath.origin).toBe("https://graph.windows.net");

    const username = client.buildUrl("/{tenantID}/users/{upnOrObjectId}", {
      upnOrObjectId: "attacker@evil.example",
    });
    expect(username.host).toBe("graph.windows.net");
    expect(username.pathname).toContain("%40evil.example");
    expect(username.pathname.startsWith(`/${TENANT}/users/`)).toBe(true);
  });

  test("never dispatches a request to a host supplied through a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ objectId: "u-1" }));
    const client = new GraphClient({ fetch, tenantId: TENANT });
    await client.getUser("victim@attacker.example");
    const dispatched = new URL(calls[0]?.url ?? "");
    expect(dispatched.host).toBe("graph.windows.net");
    expect(dispatched.protocol).toBe("https:");
  });

  test("rejects non-HTTP protocols and hostile base URLs", () => {
    expect(() => new GraphClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/{tenantID}/users")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new GraphClient({ baseUrl: "gopher://graph.windows.net" }).buildUrl("/{tenantID}/users")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes and separator payloads", () => {
    const client = new GraphClient({ tenantId: TENANT });
    const payloads = [
      "../secrets",
      "..%2Fsecrets",
      "%2e%2e/secrets",
      "%2e%2e%2fsecrets",
      "nested/../../etc/passwd",
      "back\\slash",
      "null\u0000byte",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/{tenantID}/users/{upnOrObjectId}", { upnOrObjectId: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects traversal in the tenant placeholder and in path parameter names", () => {
    const client = new GraphClient({ tenantId: "../other-tenant" });
    expect(() => client.buildUrl("/{tenantID}/users")).toThrow("Unsafe path parameter");
    const clean = new GraphClient({ tenantId: TENANT });
    expect(() =>
      clean.buildUrl("/{tenantID}/users", JSON.parse('{"__proto__":"polluted"}') as Record<string, string>)
    ).toThrow("Unsafe path parameter name");
  });

  test("percent-encodes control characters instead of emitting raw CRLF", () => {
    const client = new GraphClient({ tenantId: TENANT });
    const url = client.buildUrl("/{tenantID}/users/{upnOrObjectId}", {
      upnOrObjectId: "a\r\nX-Injected: 1",
    });
    expect(url.pathname).not.toContain("\r");
    expect(url.pathname).not.toContain("\n");
    expect(url.pathname).toContain("%0D%0A");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype keys", () => {
    const hostile: Record<string, unknown> = JSON.parse(
      '{"displayName":"g","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["displayName"]);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
  });

  test("request bodies are sanitized before they are serialized", async () => {
    const { fetch, calls } = mockFetch(() => json({ objectId: "g-1" }));
    const client = new GraphClient({ fetch, tenantId: TENANT });
    const hostile: GroupCreateParameters = JSON.parse(
      '{"displayName":"g","mailEnabled":false,"mailNickname":"g","securityEnabled":true,"__proto__":{"polluted":true}}'
    );
    await client.createGroup(hostile);
    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(sent).toContain('"displayName":"g"');
  });

  test("query inputs and MCP schemas reject polluting keys", () => {
    const client = new GraphClient({ tenantId: TENANT });
    expect(() => client.buildUrl("/{tenantID}/users", {}, JSON.parse('{"__proto__":"x"}'))).toThrow(
      "Unsafe query parameter name"
    );
    const tool = requireTool("groups_create");
    const parsed = tool.inputSchema.safeParse({
      body: JSON.parse('{"displayName":"g","mailEnabled":false,"mailNickname":"g","securityEnabled":true,"__proto__":{"x":1}}'),
    });
    expect(parsed.success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in bearer tokens and custom header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tokenClient = new GraphClient({
      fetch,
      tenantId: TENANT,
      maxRetries: 0,
      accessToken: "abc\r\nX-Evil: 1",
    });
    await expect(tokenClient.getSignedInUser()).rejects.toThrow("Invalid CRLF sequence");

    const headerClient = new GraphClient({
      fetch,
      tenantId: TENANT,
      maxRetries: 0,
      headers: { "X-Custom": "value\nX-Evil: 1" },
    });
    await expect(headerClient.getSignedInUser()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects header names that smuggle a second header", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new GraphClient({
      fetch,
      tenantId: TENANT,
      maxRetries: 0,
      headers: { "X-Evil\r\nX-Injected": "1" },
    });
    await expect(client.getSignedInUser()).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("MCP schemas reject oversized strings without pathological backtracking", () => {
    const tool = requireTool("users_create");
    const started = performance.now();
    const result = tool.inputSchema.safeParse({
      body: {
        accountEnabled: true,
        displayName: "a".repeat(200_000),
        mailNickname: "m",
        userPrincipalName: "u@contoso.com",
        passwordProfile: { password: "p" },
      },
    });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("path parameter schema rejects traversal quickly on adversarial input", () => {
    const tool = requireTool("users_get");
    const started = performance.now();
    const result = tool.inputSchema.safeParse({ upnOrObjectId: `${"a".repeat(100_000)}/../..` });
    expect(result.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested input is rejected without exhausting the stack", async () => {
    let deep: Record<string, unknown> = {};
    for (let index = 0; index < 5_000; index += 1) {
      deep = { nested: deep };
    }
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;
    expect(exceedsMaxDepth(deep)).toBe(true);
    expect(exceedsMaxDepth(cyclic)).toBe(true);

    const server = createMcpServer(new GraphClient({ tenantId: TENANT }));
    const result = await server.callTool("groups_get", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input nesting too deep");
  });

  test("the SDK rejects bodies nested beyond the depth limit", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new GraphClient({ fetch, tenantId: TENANT, maxRetries: 0 });
    let nested: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      nested = { nested };
    }
    await expect(
      client.createGroup({ displayName: "g", mailEnabled: false, mailNickname: "g", securityEnabled: true, extra: nested })
    ).rejects.toThrow("Payload nesting too deep");
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages never expose the bearer token", async () => {
    const token = "secret-bearer-value";
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new GraphClient({ fetch, tenantId: TENANT, accessToken: token, maxRetries: 0 });
    const error: unknown = await client.getUser("u-1").catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("HTTP 401");
  });

  test("transport errors are redacted before they surface", async () => {
    const token = "secret-bearer-value";
    const failingFetch: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${token}`);
    };
    const client = new GraphClient({ fetch: failingFetch, tenantId: TENANT, accessToken: token, maxRetries: 0 });
    const error: unknown = await client.getUser("u-1").catch((caught: unknown) => caught);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
    expect(redactSecrets("access_token=abc123&x=1")).toBe("access_token=[redacted]&x=1");
  });

  test("concurrent refreshes collapse into a single acquisition", async () => {
    let acquisitions = 0;
    const provider = createTokenProvider(async () => {
      acquisitions += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${acquisitions}`;
    });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => provider.getToken()));
    expect(acquisitions).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
    expect(acquisitions).toBe(2);
  });

  test("a failed refresh does not poison later acquisitions", async () => {
    let attempts = 0;
    const provider = createTokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "recovered-token";
    });
    await expect(provider.getToken()).rejects.toThrow("refresh failed");
    await expect(provider.getToken()).resolves.toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("concurrent SDK calls share one token and one Authorization header", async () => {
    let acquisitions = 0;
    const provider = createTokenProvider(async () => {
      acquisitions += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "shared-token";
    });
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new GraphClient({ fetch, tenantId: TENANT, tokenProvider: provider });
    const tools = createMcpTools(client);
    const listUsers = tools.find((entry) => entry.name === "users_list");
    if (!listUsers) {
      throw new Error("users_list tool missing");
    }
    await Promise.all([
      client.listUsers(),
      client.listGroups(),
      client.listDomains(),
      listUsers.handler({}),
      client.listApplications(),
    ]);
    expect(acquisitions).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });
});
