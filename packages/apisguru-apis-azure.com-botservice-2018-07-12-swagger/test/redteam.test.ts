import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  hasDotSegment,
  redactSecrets,
  serializeBody,
  type Bot,
  type FetchLike,
} from "../src/client";
import { TokenProvider, createAuthorizedFetch } from "../src/auth";
import { createMcpServer } from "../src/mcp";
import { exceedsDepth } from "../src/security";

const CRLF = "\r\n";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(reply: () => Response = () => json(BOT)): {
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
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return reply();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BOT: Bot = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.BotService/botServices/mybot",
  location: "global",
  name: "mybot",
  properties: { displayName: "My Bot", msaAppId: "msa-app-id" },
  type: "Microsoft.BotService/botServices",
};

const BOT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "mybot" };

const SECRET_TOKEN = "super-secret-bearer-token";

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative inputs cannot leave the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of [
      "//evil.test/steal",
      "https://evil.test/steal",
      "/providers/Microsoft.BotService/operations",
    ]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).not.toBe("evil.test");
    }
  });

  test("credentialed base URLs are rejected before any request", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/providers/Microsoft.BotService/operations")).toThrow(
      "Credentials are not allowed"
    );
  });

  test("non-HTTP base URL protocols are rejected", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/providers/Microsoft.BotService/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot-segment payloads are encoded, never resolved", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.botsGet({ ...BOT_PARAMS, resourceName: "../../admin/secrets" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).not.toContain("/admin/secrets");
    expect(pathname).not.toContain("/../");
    expect(pathname.endsWith("botServices/..%2F..%2Fadmin%2Fsecrets")).toBe(true);
  });

  test("percent-encoded traversal is double-encoded by the SDK", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.botConnectionGet({ ...BOT_PARAMS, connectionName: "%2e%2e%2f%2e%2e" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).not.toContain("..");
    expect(pathname.endsWith("Connections/%252e%252e%252f%252e%252e")).toBe(true);
  });

  test("literal dot segments in a request path are rejected", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(hasDotSegment("/a/../b")).toBe(true);
    expect(() => client.buildUrl("/providers/../secrets")).toThrow("Path traversal is not allowed");
  });

  test("control characters in path parameters are rejected before any request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(
      client.botsGet({ ...BOT_PARAMS, resourceName: "mybot\u0000/../../admin" })
    ).rejects.toThrow("control characters");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("request bodies never copy __proto__/constructor/prototype", () => {
    const hostile = JSON.parse(
      '{"name":"mybot","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}'
    );
    const serialized = serializeBody(hostile);
    expect(serialized).toBe('{"name":"mybot"}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluted response payloads stay inert", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response('{"__proto__":{"polluted":true},"value":[]}', {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const result: unknown = await client.operationsList();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((result as Record<string, unknown>).value).toEqual([]);
  });

  test("MCP strict schemas reject prototype-pollution keys", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json(BOT) }));
    const payload = JSON.parse('{"subscriptionId":"sub","__proto__":{"isAdmin":true}}');
    const result = await server.callTool("bots_list", payload);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in custom header values is rejected", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": `a${CRLF}X-Evil: 1` } });
    await expect(client.botsGet(BOT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in the bearer token is rejected", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: `tok${CRLF}X-Evil: 1` });
    await expect(client.botsGet(BOT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("NUL and other control characters are rejected in header values", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\u0000b" } });
    await expect(client.botsGet(BOT_PARAMS)).rejects.toThrow("control character");
  });

  test("CRLF in api-version query values is rejected", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.buildUrl("/providers/Microsoft.BotService/operations", {
        "api-version": `2018-07-12${CRLF}X-Evil: 1`,
      })
    ).toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested MCP input is rejected without exhausting the stack", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json(BOT) }));
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 500; i += 1) {
      nested = { child: nested };
    }
    expect(exceedsDepth(nested)).toBe(true);
    const result = await server.callTool("bots_create", {
      ...BOT_PARAMS,
      body: nested,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth");
  });

  test("oversized MCP input is rejected before schema parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json(BOT) }));
    const result = await server.callTool("bots_check_name_availability", {
      body: { name: "a".repeat(2_000_000) },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("payload too large");
  });

  test("oversized field values fail bounded Zod schemas quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json(BOT) }));
    const started = Date.now();
    const result = await server.callTool("bots_get", {
      ...BOT_PARAMS,
      resourceName: "a".repeat(500_000),
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("path-length input does not blow the stack in dot-segment scanning", () => {
    const hostile = `/${"a/".repeat(20_000)}b`;
    expect(hasDotSegment(hostile)).toBe(false);
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl(hostile)).not.toThrow();
    expect(hasDotSegment(`/${"a/".repeat(20_000)}./`)).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("bearer tokens are redacted from surfaced error messages", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket failure while sending Bearer ${SECRET_TOKEN}`);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: SECRET_TOKEN,
      maxRetries: 0,
    });
    const error = await client.botsGet(BOT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET_TOKEN);
    expect(message).toContain("[redacted]");
  });

  test("ApiError messages never echo the access token", async () => {
    const fetchImpl: FetchLike = async () =>
      json({ error: { code: "401", message: "unauthorized" } }, 401);
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET_TOKEN, maxRetries: 0 });
    const error = await client.botsGet(BOT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET_TOKEN);
  });

  test("redactSecrets removes both bearer prefixes and known secrets", () => {
    const text = `Authorization: Bearer ${SECRET_TOKEN} (${SECRET_TOKEN})`;
    const redacted = redactSecrets(text, [SECRET_TOKEN]);
    expect(redacted).not.toContain(SECRET_TOKEN);
    expect(redacted).toContain("[redacted]");
  });

  test("concurrent 401s collapse into exactly one extra refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    let unauthorized = 8;
    const fetchImpl: FetchLike = async () => {
      if (unauthorized > 0) {
        unauthorized -= 1;
        return json({ error: { code: "401" } }, 401);
      }
      return json(BOT);
    };
    const authorized = createAuthorizedFetch({ tokenProvider: provider, fetch: fetchImpl });
    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        authorized("https://management.azure.com/providers/Microsoft.BotService/operations")
      )
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(refreshes).toBe(2);
  });

  test("a refresh returning a CRLF-bearing token is rejected, never sent", async () => {
    const provider = new TokenProvider({ refresh: async () => `tok${CRLF}X-Evil: 1` });
    const { fetch, calls } = recordingFetch();
    const authorized = createAuthorizedFetch({ tokenProvider: provider, fetch });
    await expect(
      authorized("https://management.azure.com/providers/Microsoft.BotService/operations")
    ).rejects.toThrow("illegal characters");
    expect(calls).toHaveLength(0);
  });

  test("an empty refreshed token is rejected", async () => {
    const provider = new TokenProvider({ refresh: async () => "" });
    await expect(provider.getToken()).rejects.toThrow("empty access token");
  });
});
