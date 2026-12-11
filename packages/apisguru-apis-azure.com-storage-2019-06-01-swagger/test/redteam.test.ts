import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  assertSafeHeader,
  assertSafePayload,
  type FetchLike,
  type StorageAccountCreateParameters,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { inspectInput } from "../src/guards";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "myResourceGroup";
const ACCOUNT_NAME = "sto1125";
const ACCOUNT_PARAMS = { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME } as const;
const BASE = "https://management.azure.com";

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: number[] } {
  const calls: number[] = [];
  const fetchImpl: FetchLike = async () => {
    calls.push(calls.length + 1);
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function deep(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

describe("redteam: SSRF and origin override", () => {
  test("host-like path parameters stay inside the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "sub@evil.test" });
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toContain("sub%40evil.test");
    for (const attack of ["//evil.test", "https://evil.test", "../evil.test"]) {
      expect(() =>
        client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: attack })
      ).toThrow("Unsafe path parameter");
    }
  });

  test("non-http base URLs and missing path parameters are refused", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://management.azure.com", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("redteam: path traversal", () => {
  test("traversal, encoded slashes, backslashes and control characters are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const attacks = ["../other", "..%2fother", "%2e%2e%2fother", "a/b", "a\\b", "..\\other", "a\u0000b", "a\nb"];
    for (const attack of attacks) {
      expect(() =>
        client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: attack })
      ).toThrow("Unsafe path parameter");
    }
  });

  test("MCP path parameters reject traversal shapes", () => {
    const schema = tool("private_endpoint_connections_get").inputSchema;
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    expect(schema.safeParse({ ...base, privateEndpointConnectionName: "pe-1" }).success).toBe(true);
    for (const attack of ["../../subscriptions", "a/b", "a\\b", "..%2f.."]) {
      expect(schema.safeParse({ ...base, privateEndpointConnectionName: attack }).success).toBe(false);
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("hostile JSON keys are refused before serialization", async () => {
    const protoPayload = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    expect(() => assertSafePayload(protoPayload)).toThrow("Unsafe object key refused: __proto__");
    expect(() => assertSafePayload(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow(
      "Unsafe object key refused: constructor"
    );
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const body = JSON.parse(
      '{"kind":"Storage","location":"eastus","sku":{"name":"Standard_LRS"},"__proto__":{"polluted":true}}'
    ) as unknown as StorageAccountCreateParameters;
    await expect(client.createAccount(ACCOUNT_PARAMS, body)).rejects.toThrow("Unsafe object key refused");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query keys and MCP inputs refuse prototype keys", async () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/operations", {}, query)).toThrow("Unsafe query parameter refused");
    const result = await tool("storage_accounts_list").handler(JSON.parse('{"__proto__":{"x":1}}'));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Unsafe object key refused");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values with CRLF are refused", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow(
      "Unsafe header value refused"
    );
    expect(() => new OrchidClient({ headers: { "Bad Name": "x" } })).toThrow("Unsafe header name refused");
    expect(() => assertSafeHeader("Authorization", "Basic abc")).toThrow("Malformed Authorization header refused");
    expect(() => assertSafeHeader("Authorization", "Bearer a\nb")).toThrow("Unsafe header value refused");
  });

  test("an injected bearer token aborts before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Unsafe header value refused");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deep nesting and oversized strings are refused iteratively", () => {
    expect(inspectInput(deep(500))).toBe("Tool input nesting too deep");
    expect(inspectInput({ s: "a".repeat(70_000) })).toBe("Tool input string too large");
    expect(inspectInput({ ok: "fine" })).toBeNull();
    expect(() => assertSafePayload(deep(500))).toThrow("Payload nesting too deep");
  });

  test("MCP schemas reject hostile payloads quickly", () => {
    const update = tool("storage_accounts_update");
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    const started = Date.now();
    expect(update.inputSchema.safeParse({ ...base, parameters: { properties: deep(400) } }).success).toBe(false);
    expect(update.inputSchema.safeParse({ ...base, accountName: "a".repeat(100_000) }).success).toBe(false);
    expect(
      update.inputSchema.safeParse({ ...base, parameters: { tags: { k: "v".repeat(100_000) } } }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("credentials never appear in error messages or bodies", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() =>
      json({ error: { message: "denied" }, access_token: secret, nested: { client_secret: secret } }, 401)
    );
    const client = new OrchidClient({ fetch, accessToken: secret, subscriptionId: SUB_ID, maxRetries: 0 });
    const error = await client.listOperations().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(JSON.stringify(error.body)).not.toContain(secret);
      expect(JSON.stringify(error.body)).toContain("[REDACTED]");
    }
    const toolError = await tool("storage_accounts_get_properties").handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
    });
    expect(toolError.isError).toBe(true);
    expect(toolError.content[0]?.text ?? "").not.toContain(secret);
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const headers: string[] = [];
    const client = new OrchidClient({
      fetch: async (input, init) => {
        headers.push(new Headers(init?.headers).get("Authorization") ?? "");
        return fetch(input, init);
      },
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.listOperations(), client.listSkus(), client.listStorageAccounts()]);
    expect(refreshes).toBe(1);
    expect(new Set(headers)).toEqual(new Set(["Bearer token-1"]));
  });
});
