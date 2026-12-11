import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { sanitizeHeaderName, sanitizeHeaderValue, serializeBody } from "../src/security";

const SUB = "subid";
const RG = "rg1";
const NW = "nw1";
const TOKEN = "super-secret-bearer-token-value";

function okFetch(): FetchLike {
  return async () => new Response("{}", { status: 200 });
}

describe("red team: hostile input is refused", () => {
  test("blocks SSRF origin overrides and credentialed base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" })).toThrow("Credentials in URL");
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" })).toThrow("Credentials in URL");
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com/?next=evil.test" })).toThrow("query or fragment");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/\\evil.test")).toThrow("Illegal character");
    expect(() => client.buildUrl("/subscriptions/\r\nHost: evil.test")).toThrow("Illegal character");
    expect(client.buildUrl(`/subscriptions/${SUB}`).origin).toBe("https://management.azure.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });

  test("blocks path traversal, encoded slashes and oversized path parameters", async () => {
    const client = new OrchidClient({ fetch: okFetch(), maxRetries: 0 });
    await expect(client.getNetworkWatcher(SUB, RG, "../../admin")).rejects.toThrow("path traversal");
    await expect(client.getNetworkWatcher(SUB, RG, "%2e%2e%2fadmin")).rejects.toThrow("path traversal");
    await expect(client.getNetworkWatcher(SUB, RG, "a%2Fb")).rejects.toThrow("path traversal");
    await expect(client.getNetworkWatcher(SUB, RG, "a%5Cb")).rejects.toThrow("path traversal");
    await expect(client.getNetworkWatcher(SUB, RG, "bad%zz")).rejects.toThrow("Malformed percent-encoding");
    await expect(client.getNetworkWatcher(SUB, RG, "x".repeat(600))).rejects.toThrow("too long");
    await expect(client.getNetworkWatcher(SUB, RG, "nw\r\n1")).rejects.toThrow("control character");
  });

  test("strips prototype-polluting body keys and refuses them in query parameters", () => {
    const body = JSON.parse(
      '{"name":"nw1","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as Record<string, unknown>;
    const serialized = serializeBody(body) ?? "";
    expect(serialized).toContain("nw1");
    expect(serialized).not.toContain("__proto__");
    expect(serialized).not.toContain("prototype");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const client = new OrchidClient();
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions", pollutedQuery)).toThrow("Forbidden query parameter");
  });

  test("rejects CRLF header injection in auth and custom headers", async () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderName("X-Bad\r\nName")).toThrow("Illegal header name");

    const injectedToken = new OrchidClient({ fetch: okFetch(), maxRetries: 0, token: "abc\r\nX-Injected: 1" });
    await expect(injectedToken.listAllNetworkWatchers(SUB)).rejects.toThrow("CRLF");

    const injectedHeader = new OrchidClient({ fetch: okFetch(), maxRetries: 0, headers: { "X-Test": "a\nb" } });
    await expect(injectedHeader.listAllNetworkWatchers(SUB)).rejects.toThrow("CRLF");

    const injectedName = new OrchidClient({ fetch: okFetch(), maxRetries: 0, headers: { "X Bad": "v" } });
    await expect(injectedName.listAllNetworkWatchers(SUB)).rejects.toThrow("Illegal header name");
  });

  test("bounds Zod schemas against deep nesting, oversized payloads and ReDoS input", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "network_watchers_create_or_update");
    if (!tool) {
      throw new Error("network_watchers_create_or_update tool missing");
    }
    const base = { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW };

    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(tool.inputSchema.safeParse({ ...base, body: deep }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: { blob: "x".repeat(1_100_000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: JSON.parse('{"__proto__":{"admin":true}}') }).success).toBe(false);

    const started = Date.now();
    const bomb = `${".".repeat(20_000)}/`;
    expect(tool.inputSchema.safeParse({ ...base, subscriptionId: bomb }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("never leaks the bearer token in error messages", async () => {
    const client = new OrchidClient({
      token: TOKEN,
      maxRetries: 0,
      fetch: async () => {
        throw new Error(`upstream rejected ${TOKEN}`);
      },
    });
    const error = await client.listAllNetworkWatchers(SUB).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[redacted]");
    }

    const server = createMcpServer(client);
    const result = await server.callTool("network_watchers_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(TOKEN);
  });

  test("serialises concurrent OAuth refresh into a single request", async () => {
    const client = new OrchidClient({ token: "stale-token" });
    let calls = 0;
    const source = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-${calls}`;
    };
    const results = await Promise.all([client.refreshToken(source), client.refreshToken(source), client.refreshToken(source)]);
    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe("fresh-1");
    await expect(client.refreshToken(async () => "bad\r\ntoken")).rejects.toThrow("CRLF");
  });

  test("MCP schemas refuse traversal and control characters in path parameters", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: okFetch() }));
    const traversal = await server.callTool("network_watchers_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: "../secrets",
    });
    expect(traversal.isError).toBe(true);
    expect(traversal.content[0]?.text ?? "").toContain("Invalid input");

    const crlf = await server.callTool("network_watchers_get", {
      subscriptionId: `${SUB}\r\nX-Injected: 1`,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(crlf.isError).toBe(true);
    expect(crlf.content[0]?.text ?? "").not.toContain("X-Injected");
  });

  test("refuses cyclic and oversized request bodies before sending", async () => {
    const client = new OrchidClient({ fetch: okFetch(), maxRetries: 0 });
    const cyclic: Record<string, unknown> = { name: NW };
    cyclic.self = cyclic;
    await expect(client.createOrUpdateNetworkWatcher(SUB, RG, NW, cyclic)).rejects.toThrow("cycle");
    await expect(
      client.createOrUpdateNetworkWatcher(SUB, RG, NW, { blob: "x".repeat(1_100_000) })
    ).rejects.toThrow("maximum size");
  });
});
