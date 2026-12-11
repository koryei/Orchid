import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SecurityError,
  assertNoPrototypePollution,
  redact,
  type FetchLike,
  type StorageAccount,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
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
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ACCOUNT: StorageAccount = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto8596",
  kind: "Storage",
  location: "eastus",
  name: "sto8596",
  sku: { name: "Standard_GRS" },
};

const SECRET = "super-secret-bearer-value";

describe("red-team: SSRF and origin override", () => {
  test("refuses non-http(s) base URLs before any request is issued", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const opaque = new OrchidClient({ baseUrl: "file:///etc/passwd", fetch });
    expect(() => opaque.buildUrl("/providers/Microsoft.Storage/operations")).toThrow();
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test", fetch });
    expect(() => ftp.buildUrl("/providers/Microsoft.Storage/operations")).toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });

  test("refuses base URLs that embed credentials", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@management.azure.com" })).toThrow(
      "must not embed credentials"
    );
  });

  test("refuses path segments that would escape the configured origin", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow(SecurityError);
    expect(() => client.buildUrl("/providers/../../etc/passwd")).toThrow("traversal");
    expect(() => client.buildUrl("/providers/%2e%2e/keys")).toThrow("traversal");
  });

  test("never issues a request to an attacker-controlled host", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.storageAccountsGetProperties({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
    });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("red-team: path traversal in path parameters", () => {
  const client = (): OrchidClient => new OrchidClient({ fetch: mockFetch(() => json({})).fetch });

  test("rejects dot-dot segments", async () => {
    await expect(client().storageAccountsList({ subscriptionId: "../../admin" })).rejects.toThrow("traversal");
    await expect(
      client().storageAccountsGetProperties({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "..",
      })
    ).rejects.toThrow(SecurityError);
  });

  test("rejects percent-encoded dot segments and encoded slashes", async () => {
    await expect(client().skusList({ subscriptionId: "%2e%2e" })).rejects.toThrow(SecurityError);
    await expect(client().usageList({ subscriptionId: "a%2fb" })).rejects.toThrow(SecurityError);
    await expect(client().usageList({ subscriptionId: "a%5Cb" })).rejects.toThrow(SecurityError);
  });

  test("rejects raw slashes, backslashes and empty segments", async () => {
    await expect(client().storageAccountsList({ subscriptionId: "a/b" })).rejects.toThrow("Illegal character");
    await expect(client().storageAccountsList({ subscriptionId: "a\\b" })).rejects.toThrow("Illegal character");
    await expect(client().storageAccountsList({ subscriptionId: "" })).rejects.toThrow("Missing required path");
  });

  test("still percent-encodes legitimate values", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const safe = new OrchidClient({ fetch });
    await safe.storageAccountsList({ subscriptionId: "sub id" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Storage/storageAccounts"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    const client = new OrchidClient({ fetch });
    await expect(
      client.storageAccountsCreate({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "sto4445",
        body: { ...{ sku: { name: "Standard_GRS" }, kind: "Storage", location: "eastus" }, ...polluted },
      })
    ).rejects.toThrow("Illegal object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects nested constructor.prototype payloads", () => {
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":1}}}}');
    expect(() => assertNoPrototypePollution(nested)).toThrow(SecurityError);
    expect(() => assertNoPrototypePollution({ ok: [1, "two", null] })).not.toThrow();
  });

  test("rejects polluting query parameter names", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.Storage/operations", hostileQuery)).toThrow(
      "Illegal query key rejected"
    );
  });

  test("MCP tools refuse polluted input with a redacted error envelope", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT)).fetch }));
    const result = await server.callTool(
      "storage_accounts_delete",
      JSON.parse('{"subscriptionId":"sub","resourceGroupName":"rg","accountName":"sto2434","__proto__":{"x":1}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("PROTOTYPE_POLLUTION");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in caller headers before any request", async () => {
    const client = new OrchidClient({
      headers: { "X-Test": "a\r\nX-Injected: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF");
  });

  test("rejects CRLF in the bearer token", async () => {
    const client = new OrchidClient({
      accessToken: "abc\r\nX-Injected: 1",
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF");
  });

  test("rejects CRLF in query values and invalid header names", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.buildUrl("/providers/Microsoft.Storage/operations", { "api-version": "1\r\nHost: evil" })
    ).toThrow("Invalid CRLF");
    const { fetch } = mockFetch(() => json({}));
    const badName = new OrchidClient({ headers: { "Bad Header": "v" }, fetch });
    return expect(badName.operationsList()).rejects.toThrow("Invalid HTTP header name");
  });

  test("caller headers cannot override the authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessToken: "real-token",
      headers: { authorization: "Basic attacker" },
    });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer real-token");
  });
});

describe("red-team: ReDoS and resource exhaustion", () => {
  test("refuses oversized MCP input without parsing it", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT)).fetch }));
    const result = await server.callTool("storage_accounts_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: { tags: { big: "a".repeat(70_000) } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("PAYLOAD_TOO_LARGE");
  });

  test("refuses deeply nested MCP input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT)).fetch }));
    let deep: unknown = 1;
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("storage_accounts_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: deep as unknown as Record<string, never>,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("PAYLOAD_TOO_DEEP");
  });

  test("long hostile strings are rejected quickly by bounded schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "storage_accounts_get_properties");
    if (!tool) {
      throw new Error("tool missing");
    }
    const started = Date.now();
    const hostile = `${"a".repeat(50_000)}${"!".repeat(50_000)}`;
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: hostile,
      resourceGroupName: hostile,
      accountName: hostile,
    });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schemas reject traversal and IP rule smuggling", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "storage_accounts_create");
    if (!tool) {
      throw new Error("tool missing");
    }
    const traversal = tool.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "../../etc",
      accountName: "sto4445",
      body: { sku: { name: "Standard_GRS" }, kind: "Storage", location: "eastus" },
    });
    const smuggled = tool.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: {
        sku: { name: "Standard_GRS" },
        kind: "Storage",
        location: "eastus",
        properties: { networkAcls: { defaultAction: "Deny", ipRules: [{ value: "1.2.3.4; DROP" }] } },
      },
    });
    expect(traversal.success).toBe(false);
    expect(smuggled.success).toBe(false);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("transport errors never echo the bearer token", async () => {
    const failing: FetchLike = () => Promise.reject(new Error(`connect failed for token ${SECRET}`));
    const client = new OrchidClient({ accessToken: SECRET, fetch: failing, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
    expect(String((error as Error).message)).toContain("[REDACTED]");
  });

  test("API errors expose status but never the token value", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: `bad token ${SECRET}` }, 401));
    const client = new OrchidClient({ accessToken: SECRET, fetch, maxRetries: 0 });
    const error = await client.storageAccountsList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).toBe("HTTP 401 for GET /subscriptions/sub/providers/Microsoft.Storage/storageAccounts");
      expect(error.message).not.toContain(SECRET);
    }
  });

  test("redact() masks bearer tokens, secrets and SAS signatures", () => {
    expect(redact(`Authorization: Bearer ${SECRET}`)).not.toContain(SECRET);
    expect(redact("https://x.test/blob?sig=abcdef123")).not.toContain("abcdef123");
    expect(redact("password=hunter2")).not.toContain("hunter2");
  });

  test("concurrent refreshes share a single in-flight exchange", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    let exchanges = 0;
    const exchange = async (): Promise<string> => {
      exchanges += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "rotated-token";
    };
    const results = await Promise.all([client.refreshAccessToken(exchange), client.refreshAccessToken(exchange)]);
    expect(exchanges).toBe(1);
    expect(results).toEqual(["rotated-token", "rotated-token"]);
    expect(await client.refreshAccessToken(async () => "next-token")).toBe("next-token");
    expect(exchanges).toBe(1);
  });

  test("a failed refresh releases the mutex for the next attempt", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.refreshAccessToken(async () => {
        throw new Error("refresh denied");
      })
    ).rejects.toThrow("refresh denied");
    expect(await client.refreshAccessToken(async () => "recovered")).toBe("recovered");
  });
});
