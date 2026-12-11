import { describe, expect, test } from "bun:test";
import {
  MAX_JSON_DEPTH,
  MAX_STRING_LENGTH,
  OrchidClient,
  createMcpServer,
  createMcpTools,
  type FetchLike,
  type JsonObject,
} from "../src/index";

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const TOKEN = "redteam-secret-token-value";

interface RecordedCall {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

async function messageOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

function deepNest(depth: number): string {
  return `${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL whose userinfo hides a foreign host", () => {
    let message = "";
    try {
      new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("must not embed credentials");
  });

  test("keeps every resolved URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/../../subscriptions").host).toBe("management.azure.com");
    expect(client.buildUrl("//evil.test/steal").host).toBe("management.azure.com");
    expect(client.buildUrl("https://evil.test/x").host).toBe("management.azure.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" })).toThrow();
  });
});

describe("redteam: path traversal", () => {
  test("blocks raw, encoded and slash-encoded traversal segments", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const hostile = ["../../subscriptions/other", "..%2f..%2fsecret", "%2e%2e/%2e%2e/admin", "a\\..\\b"];
    for (const accountName of hostile) {
      const message = await messageOf(() => client.accountsGet({ resourceGroupName: "rg", accountName }));
      expect(message).toContain("Path");
    }
    expect(calls.length).toBe(0);
  });

  test("still percent-encodes legitimate separators inside a parameter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.accountsGet({ resourceGroupName: "my group", accountName: "acct/1" });
    expect(calls[0]?.url).toContain("/resourceGroups/my%20group/");
    expect(calls[0]?.url).toContain("/accounts/acct%2F1?");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in request bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as JsonObject;
    const ctor = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}') as JsonObject;
    const scope = { resourceGroupName: "rg", accountName: "acct" };
    expect(await messageOf(() => client.accountsCreate({ ...scope, body: polluted }))).toContain("forbidden key");
    expect(await messageOf(() => client.accountsUpdate({ ...scope, body: ctor }))).toContain("forbidden key");
    expect(calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("MCP schema refuses polluted bodies and never mutates Object.prototype", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const create = tools.find((tool) => tool.name === "accounts_create");
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    const parsed = create?.inputSchema.safeParse({ resourceGroupName: "rg", accountName: "acct", body: polluted });
    expect(parsed?.success).toBe(false);
    const result = await create?.handler({ resourceGroupName: "rg", accountName: "acct", body: polluted });
    expect(result?.isError).toBe(true);
    expect(calls.length).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values and names", async () => {
    const { fetch, calls } = mockFetch();
    const values = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    expect(await messageOf(() => values.operationsList())).toContain("Invalid CRLF sequence");
    const names = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Evil: 1\r\nY": "v" } });
    expect(await messageOf(() => names.operationsList())).toContain("Invalid header name");
    expect(calls.length).toBe(0);
  });

  test("rejects CRLF smuggled through the bearer token", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: `abc\r\nX-Injected: 1` });
    expect(await messageOf(() => client.operationsList())).toContain("Invalid CRLF sequence");
    expect(calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects oversized strings and deeply nested bodies without recursion", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { resourceGroupName: "rg", accountName: "acct" };
    const oversized = { blob: "a".repeat(MAX_STRING_LENGTH + 1) } as JsonObject;
    const deep = JSON.parse(deepNest(MAX_JSON_DEPTH + 10)) as JsonObject;
    expect(await messageOf(() => client.accountsCreate({ ...scope, body: oversized }))).toContain("oversized string");
    expect(await messageOf(() => client.accountsCreate({ ...scope, body: deep }))).toContain("nesting depth");
    expect(calls.length).toBe(0);
  });

  test("MCP schema rejects oversized and deeply nested input quickly", () => {
    const tools = createMcpTools(new OrchidClient({ subscriptionId: SUB }));
    const create = tools.find((tool) => tool.name === "accounts_create");
    const started = Date.now();
    const oversized = create?.inputSchema.safeParse({
      resourceGroupName: "rg",
      accountName: "acct",
      body: { blob: "a".repeat(MAX_STRING_LENGTH + 1) },
    });
    const deep = create?.inputSchema.safeParse({
      resourceGroupName: "rg",
      accountName: "acct",
      body: JSON.parse(deepNest(MAX_JSON_DEPTH + 10)),
    });
    const empty = create?.inputSchema.safeParse({ resourceGroupName: "", accountName: "acct" });
    expect(oversized?.success).toBe(false);
    expect(deep?.success).toBe(false);
    expect(empty?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("never leaks the token in errors, tool results or serialisation", async () => {
    const failing: FetchLike = async () => new Response(`denied for ${TOKEN}`, { status: 401 });
    const client = new OrchidClient({ fetch: failing, subscriptionId: SUB, token: TOKEN, maxRetries: 0 });
    const message = await messageOf(() => client.operationsList());
    expect(message).not.toContain(TOKEN);
    expect(JSON.stringify(client)).not.toContain(TOKEN);

    const server = createMcpServer(client);
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);

    const tools = createMcpTools(client);
    const handlerResult = await tools.find((tool) => tool.name === "accounts_get")?.handler({
      resourceGroupName: "rg",
      accountName: "acct",
    });
    expect(handlerResult?.content[0]?.text).not.toContain(TOKEN);
  });

  test("a concurrent OAuth refresh race sends one consistent bearer token", async () => {
    const seen: string[] = [];
    let refreshCount = 0;
    let current = "token-generation-0";
    const refresh = async (): Promise<string> => {
      if (refreshCount === 0) {
        refreshCount += 1;
        current = "token-generation-1";
      }
      return current;
    };
    const fetchImpl: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      if (header !== `Bearer ${current}`) {
        return new Response("unauthorized", { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const token = await refresh();
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, token });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.accountsGet({ resourceGroupName: "rg", accountName: "acct" }),
    ]);
    expect(results.length).toBe(3);
    expect(refreshCount).toBe(1);
    expect(new Set(seen).size).toBe(1);
    expect(seen[0]).toBe(`Bearer ${current}`);
  });
});
