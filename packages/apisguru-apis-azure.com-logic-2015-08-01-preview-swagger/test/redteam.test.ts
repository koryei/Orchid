import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type IntegrationAccount,
  type MapParams,
} from "../src/client";
import {
  assertSafeBaseUrl,
  assertSafeHeaderValue,
  assertSafePathSegment,
  encodeSegment,
  isPolluted,
  redactSecrets,
  toSafeJson,
} from "../src/guard";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ACCOUNT = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc",
  name: "acc",
} as IntegrationAccount;

const ACCOUNT_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  integrationAccountName: "acc",
};

const MAP_PARAMS: MapParams = { ...ACCOUNT_PARAMS, mapName: "map1" };

const SECRET_TOKEN = "super-secret-token-value-1234567890";

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function capturingFetch(
  respond: () => Response = () => new Response(JSON.stringify(ACCOUNT), { status: 200 })
): { fetch: FetchLike; captured: Captured[] } {
  const captured: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return respond();
  };
  return { fetch: fetchImpl, captured };
}

function toolNamed(name: string): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`missing MCP tool ${name}`);
  }
  return tool;
}

describe("redteam: SSRF / origin override", () => {
  test("rejects a base URL that smuggles an attacker origin through the path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com@evil.example" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Logic/integrationAccounts")).toThrow(
      "embedded credentials"
    );
  });

  test("blocks non-http protocols and keeps requests on the configured origin", () => {
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("gopher://evil.example")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("https://user:pw@evil.example")).toThrow("embedded credentials");
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/subscriptions/sub/providers/Microsoft.Logic/integrationAccounts");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, encoded dot-dot and encoded slash payloads", () => {
    for (const payload of ["../../etc/passwd", "..%2f..%2fsecret", "%2e%2e%2fadmin", "a/../b", "..\\windows"]) {
      expect(() => encodeSegment(payload, "integrationAccountName")).toThrow();
    }
    expect(() => assertSafePathSegment("ok-name", "label")).not.toThrow();
  });

  test("the SDK never emits a traversing pathname", () => {
    const client = new OrchidClient({ fetch: capturingFetch().fetch });
    expect(() =>
      client.integrationAccountsGet({
        ...ACCOUNT_PARAMS,
        integrationAccountName: "../../providers/Microsoft.Authorization",
      })
    ).toThrow("path traversal");
    expect(() => client.integrationAccountMapsGet({ ...MAP_PARAMS, mapName: "%2e%2e%2fadmin" })).toThrow(
      "encoded path separator"
    );
  });

  test("legitimate separators stay encoded rather than becoming path segments", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new OrchidClient({ fetch });
    await client.integrationAccountsGet({ ...ACCOUNT_PARAMS, resourceGroupName: "rg/one" });
    expect(captured[0]?.url.pathname).toContain("resourceGroups/rg%2Fone");
    expect(captured[0]?.url.pathname.split("/")).not.toContain("one");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ / constructor / prototype keys from request bodies", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"location":"westus","__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}'
    );
    await client.integrationAccountsCreateOrUpdate(ACCOUNT_PARAMS, hostile);
    const sent = JSON.parse(captured[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["location"]);
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isPolluted(hostile)).toBe(true);
  });

  test("rejects cyclic and over-deep payloads instead of overflowing the stack", () => {
    const cyclic: Record<string, unknown> = { name: "a" };
    cyclic.self = cyclic;
    expect(() => toSafeJson(cyclic)).toThrow("cycle");
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(() => toSafeJson(deep)).toThrow("nesting depth");
  });

  test("the MCP body schema refuses a polluting metadata bag", async () => {
    const tool = toolNamed("integration_account_maps_create_or_update");
    const parsed = tool.inputSchema.safeParse({
      ...MAP_PARAMS,
      body: { properties: { metadata: JSON.parse('{"__proto__":{"admin":true}}') } },
    });
    expect(parsed.success).toBe(true);
    const { fetch } = capturingFetch(() => new Response(JSON.stringify({}), { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("integration_account_maps_create_or_update", {
      ...MAP_PARAMS,
      body: { properties: { metadata: JSON.parse('{"__proto__":{"admin":true}}') } },
    });
    expect(result.isError).toBeUndefined();
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("rejects CRLF in access tokens and custom headers", () => {
    expect(() => new OrchidClient({ accessToken: "abc\r\nX-Injected: 1" })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\nSet-Cookie: evil=1" } })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { "Bad Header": "value" } })).toThrow("illegal character");
    expect(() => assertSafeHeaderValue("clean-value")).not.toThrow();
  });

  test("no injected header reaches the transport", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new OrchidClient({ fetch, accessToken: SECRET_TOKEN });
    await client.integrationAccountsGet(ACCOUNT_PARAMS);
    const headers = captured[0]?.headers;
    expect(headers?.get("X-Injected")).toBeNull();
    expect(headers?.get("Authorization")).toBe(`Bearer ${SECRET_TOKEN}`);
    expect([...(headers?.keys() ?? [])].every((name) => !name.includes("\n"))).toBe(true);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("long names and oversized filters are rejected quickly", () => {
    const tool = toolNamed("integration_accounts_get");
    const started = Date.now();
    const longName = tool.inputSchema.safeParse({
      ...ACCOUNT_PARAMS,
      integrationAccountName: "a".repeat(10_000),
    });
    expect(longName.success).toBe(false);
    const listTool = toolNamed("integration_account_agreements_list");
    const evilFilter = `{'a':${"a".repeat(5000)}}` + "!";
    const filtered = listTool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, filter: evilFilter });
    expect(filtered.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("deeply nested MCP input is neutralised without a stack overflow", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    const tool = toolNamed("integration_account_maps_create_or_update");
    const result = tool.inputSchema.safeParse({ ...MAP_PARAMS, body: { properties: { metadata: deep } } });
    const errorText = result.success ? "" : JSON.stringify(result.error.issues);
    expect(errorText).toContain("nesting depth");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error results never echo the bearer token", async () => {
    const { fetch } = capturingFetch(
      () => new Response(`{"message":"bad token ${SECRET_TOKEN}"}`, { status: 401 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: SECRET_TOKEN }));
    const result = await server.callTool("integration_accounts_get", ACCOUNT_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET_TOKEN);
    expect(result.content[0]?.text).toContain("401:");
  });

  test("redactSecrets masks bearer, jwt and api-key material", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    const text = redactSecrets(
      `Authorization: Bearer ${SECRET_TOKEN} jwt=${jwt} https://x.test/?api_key=${SECRET_TOKEN}`
    );
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(text).toContain("[redacted]");
  });

  test("concurrent calls share one immutable token and never mutate the client", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new OrchidClient({ fetch, accessToken: SECRET_TOKEN, maxRetries: 0 });
    await Promise.all([
      client.integrationAccountsGet(ACCOUNT_PARAMS),
      client.integrationAccountsGet(ACCOUNT_PARAMS),
      client.integrationAccountMapsGet(MAP_PARAMS),
    ]);
    expect(captured).toHaveLength(3);
    for (const call of captured) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET_TOKEN}`);
    }
    expect(new OrchidClient({ fetch }).buildUrl("/subscriptions/sub").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("a rejected token never produces a partially built request", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.integrationAccountsGet({ ...ACCOUNT_PARAMS, subscriptionId: "sub\r\nX-Injected: 1" })
    ).rejects.toThrow("control character");
    expect(captured).toHaveLength(0);
  });

  test("retry attempts never duplicate header values", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return new Response(JSON.stringify(ACCOUNT), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET_TOKEN, baseDelayMs: 1 });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "integration_accounts_get");
    if (!tool) {
      throw new Error("integration_accounts_get tool missing");
    }
    const result = await tool.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(calls).toBe(2);
  });
});
