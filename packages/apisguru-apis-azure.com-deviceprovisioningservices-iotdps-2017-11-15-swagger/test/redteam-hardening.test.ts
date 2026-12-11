import { describe, expect, test } from "bun:test";
import { IotDpsClient, type FetchLike, type QueryValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { assertSafeJson } from "../src/security";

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
    return new Response(JSON.stringify({ name: "dps1", location: "eastus" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", provisioningServiceName: "dps1" };

describe("redteam hardening: SSRF host allow-listing", () => {
  test("rejects cloud metadata, loopback and private network roots", () => {
    const metadata = new IotDpsClient({ baseUrl: "http://169.254.169.254" });
    expect(() => metadata.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("SSRF blocked");
    const loopback = new IotDpsClient({ baseUrl: "http://localhost:8080" });
    expect(() => loopback.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("SSRF blocked");
    const privateNet = new IotDpsClient({ baseUrl: "http://10.1.2.3" });
    expect(() => privateNet.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("SSRF blocked");
    const lan = new IotDpsClient({ baseUrl: "http://192.168.0.7" });
    expect(() => lan.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("SSRF blocked");
    const v6 = new IotDpsClient({ baseUrl: "http://[::1]" });
    expect(() => v6.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("SSRF blocked");
  });

  test("still allows the documented public API root", () => {
    const client = new IotDpsClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/Microsoft.Devices/operations").origin).toBe("https://management.azure.com");
  });
});

describe("redteam hardening: traversal in query values", () => {
  test("rejects dot segments in query parameter values", () => {
    const client = new IotDpsClient();
    const vectors = ["../etc/passwd", "%2e%2e%2fsecrets", "..%5cwindows", "a/%2E%2E/b"];
    for (const vector of vectors) {
      expect(() =>
        client.buildUrl("/providers/Microsoft.Devices/operations", { "api-version": vector })
      ).toThrow("Path traversal rejected");
    }
  });

  test("keeps ordinary query values intact", () => {
    const client = new IotDpsClient();
    const url = client.buildUrl("/providers/Microsoft.Devices/operations", { "api-version": "2017-11-15" });
    expect(url.searchParams.get("api-version")).toBe("2017-11-15");
  });
});

describe("redteam hardening: prototype pollution", () => {
  test("rejects cyclic payloads instead of recursing forever", () => {
    const cyclic: Record<string, unknown> = { name: "dps1" };
    cyclic.self = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow("Cyclic JSON payload rejected");
  });

  test("rejects nested constructor.prototype chains", () => {
    const payload = JSON.parse('{"safe":{"constructor":{"prototype":{"isAdmin":true}}}}');
    expect(() => assertSafeJson(payload)).toThrow("Unsafe JSON key rejected");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects reserved names in query parameters", () => {
    const client = new IotDpsClient();
    const query = JSON.parse('{"prototype":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations", query)).toThrow(
      "Unsafe query parameter name"
    );
    const nested = JSON.parse('{"constructor":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations", nested)).toThrow(
      "Unsafe query parameter name"
    );
  });
});

describe("redteam hardening: CRLF in header names", () => {
  test("rejects header names carrying CRLF before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotDpsClient({ fetch, maxRetries: 0, headers: { "X-Test\r\nX-Injected": "1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam hardening: ReDoS and oversized MCP input", () => {
  test("bounded apiVersion schema rejects pathological strings quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ apiVersion: "1".repeat(50_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ apiVersion: `${"9-".repeat(20_000)}x` }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("MCP schemas reject deep nesting and oversized strings", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_provisioning_service");
    if (!tool) {
      throw new Error("get_provisioning_service tool missing");
    }
    const nested = JSON.parse(`${"[".repeat(400)}${"]".repeat(400)}`);
    expect(tool.inputSchema.safeParse(nested).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, provisioningServiceName: "a".repeat(10_000) }).success).toBe(false);
  });
});

describe("redteam hardening: token leakage", () => {
  test("MCP error text never echoes the access token", async () => {
    const secret = "mcp-secret-token-value";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ Code: "401", Message: `bad credential ${secret}` }), { status: 401 });
    const server = createMcpServer(new IotDpsClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 }));
    const result = await server.callTool("get_provisioning_service", PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });
});

describe("redteam hardening: refresh race", () => {
  test("a failed refresh is not cached and the next call retries it", async () => {
    const { fetch } = mockFetch();
    let attempts = 0;
    const client = new IotDpsClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh denied by authority");
        }
        return "token-ok";
      },
    });
    await expect(client.operationsList()).rejects.toThrow("refresh denied");
    await expect(client.operationsList()).resolves.toBeDefined();
    expect(attempts).toBe(2);
  });

  test("concurrent callers share one failing refresh and recover afterwards", async () => {
    const { fetch } = mockFetch();
    let attempts = 0;
    const client = new IotDpsClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (attempts === 1) {
          throw new Error("authority unavailable");
        }
        return "token-ok";
      },
    });
    const settled = await Promise.all(
      [client.operationsList(), client.listKeys(PARAMS), client.listValidSkus(PARAMS)].map((pending) =>
        pending.catch((error: unknown) => error)
      )
    );
    expect(settled.every((entry) => entry instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.operationsList()).resolves.toBeDefined();
    expect(attempts).toBe(2);
  });
});
