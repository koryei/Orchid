import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotDpsClient,
  type FetchLike,
  type ProvisioningServiceDescription,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { assertSafeJson, redactSecrets } from "../src/security";

const SERVICE: ProvisioningServiceDescription = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices/dps1",
  name: "dps1",
  location: "eastus",
};

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(SERVICE), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", provisioningServiceName: "dps1" };

describe("redteam: SSRF and origin override", () => {
  test("refuses an absolute URL smuggled through a path parameter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotDpsClient({ fetch });
    await expect(
      client.getProvisioningService({ ...PARAMS, provisioningServiceName: "http://169.254.169.254/latest" })
    ).rejects.toThrow("Path traversal rejected");
    expect(calls).toHaveLength(0);
  });

  test("refuses base URLs with embedded credentials or unsupported schemes", () => {
    const withUser = new IotDpsClient({ baseUrl: "https://user:pass@evil.test" });
    expect(() => withUser.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("must not embed credentials");
    const fileUrl = new IotDpsClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileUrl.buildUrl("/providers/Microsoft.Devices/operations")).toThrow();
  });

  test("keeps the request on the configured origin and path prefix", () => {
    const client = new IotDpsClient({ baseUrl: "https://management.azure.com/prefix/" });
    const url = client.buildUrl("/providers/Microsoft.Devices/operations", { "api-version": "2017-11-15" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/prefix/providers/Microsoft.Devices/operations");
  });
});

describe("redteam: path traversal", () => {
  const vectors = ["../secrets", "..%2f..%2fsecrets", "%2e%2e/secrets", "a%2Fb", "a\\b", "a\u0000b"];

  for (const vector of vectors) {
    test(`rejects ${JSON.stringify(vector)} in a path parameter`, async () => {
      const { fetch, calls } = mockFetch();
      const client = new IotDpsClient({ fetch });
      const error = await client.listKeysForKeyName({ ...PARAMS, keyName: vector }).catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(calls).toHaveLength(0);
    });
  }

  test("still encodes benign special characters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotDpsClient({ fetch });
    await client.listKeysForKeyName({ ...PARAMS, keyName: "key one" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/keys/key%20one/listkeys")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ keys in a request body", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotDpsClient({ fetch });
    const body = JSON.parse('{"location":"eastus","__proto__":{"polluted":true}}') as ProvisioningServiceDescription;
    await expect(client.createOrUpdateProvisioningService({ ...PARAMS, body })).rejects.toThrow(
      "Unsafe JSON key rejected"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects constructor.prototype chains", () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertSafeJson(payload)).toThrow("Unsafe JSON key rejected");
  });

  test("rejects prototype-polluting query parameter names", () => {
    const client = new IotDpsClient();
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations", polluted)).toThrow(
      "Unsafe query parameter name"
    );
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations", { constructor: "x" })).toThrow(
      "Unsafe query parameter name"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in the bearer token", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotDpsClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in If-Match and in custom headers", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotDpsClient({ fetch });
    await expect(
      client.getCertificate({ ...PARAMS, certificateName: "cert", ifMatch: "etag\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    const custom = new IotDpsClient({ fetch, headers: { "X-Test": "ok\nX-Injected: 1" } });
    await expect(custom.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in query values", () => {
    const client = new IotDpsClient();
    expect(() =>
      client.buildUrl("/providers/Microsoft.Devices/operations", { "api-version": "1\r\nX: y" })
    ).toThrow("Control characters rejected");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  const deep = (levels: number): string => `${"[".repeat(levels)}${"]".repeat(levels)}`;

  test("rejects deeply nested JSON bodies", async () => {
    const { fetch } = mockFetch();
    const client = new IotDpsClient({ fetch });
    const body = JSON.parse(deep(200)) as unknown as ProvisioningServiceDescription;
    await expect(client.createOrUpdateProvisioningService({ ...PARAMS, body })).rejects.toThrow("nesting too deep");
  });

  test("rejects oversized collections and strings", () => {
    expect(() => assertSafeJson({ tags: new Array(5000).fill("x") })).toThrow("JSON array too large");
    expect(() => assertSafeJson({ blob: "x".repeat(200_000) })).toThrow("JSON string value too long");
  });

  test("bounded Zod schemas reject oversized MCP input quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_provisioning_service");
    if (!tool) {
      throw new Error("get_provisioning_service tool missing");
    }
    const started = Date.now();
    const huge = tool.inputSchema.safeParse({ ...PARAMS, provisioningServiceName: "a".repeat(100_000) });
    const elapsed = Date.now() - started;
    expect(huge.success).toBe(false);
    expect(elapsed).toBeLessThan(200);
    expect(tool.inputSchema.safeParse({ ...PARAMS, subscriptionId: "sub\r\nX: 1" }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the access token", async () => {
    const secret = "sup3r-secret-token-value";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ Code: "401", Message: `denied for Bearer ${secret}` }), { status: 401 });
    const client = new IotDpsClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String(error instanceof Error ? error.message : "")).not.toContain(secret);
    expect(redactSecrets(`boom Bearer ${secret}`, [secret])).not.toContain(secret);
  });

  test("network errors are redacted before they surface", async () => {
    const secret = "network-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed with ${secret}`);
    };
    const client = new IotDpsClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(String(error instanceof Error ? error.message : "")).not.toContain(secret);
  });

  test("concurrent calls share exactly one OAuth refresh", async () => {
    const { fetch } = mockFetch();
    let refreshes = 0;
    let issued = 0;
    const client = new IotDpsClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.operationsList(),
      client.listKeys(PARAMS),
      client.listValidSkus(PARAMS),
      client.listCertificates(PARAMS),
    ]);
    expect(refreshes).toBe(1);
  });
});
