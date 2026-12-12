import { describe, expect, test } from "bun:test";
import { MariaDBClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { hang, raw, reply, scriptedFetch } from "./chaos-helpers";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";

describe("chaos: hybrid retry edge cases", () => {
  test("an HTTP-date Retry-After falls back to the linear backoff", async () => {
    const mock = scriptedFetch([
      reply({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
      reply({ value: [] }),
    ]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 5 });
    const started = performance.now();
    await client.listOperations();
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(mock.calls).toHaveLength(2);
  });

  test("a 503 followed by a hang still fails after the timeout", async () => {
    const mock = scriptedFetch([reply({ message: "down" }, 503), hang()]);
    const client = new MariaDBClient({
      fetch: mock.fetch,
      maxRetries: 1,
      timeoutMs: 10,
      baseDelayMs: 1,
    });
    await expect(client.listOperations()).rejects.toThrow("aborted mid-flight");
    expect(mock.calls).toHaveLength(2);
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const mock = scriptedFetch([raw("", 200), raw("", 200)]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.deleteServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toBeUndefined();
    await expect(client.restartServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toBeUndefined();
  });
});

describe("chaos: response sanitisation", () => {
  test("prototype keys in a successful response are dropped", async () => {
    const mock = scriptedFetch([raw('{"__proto__":{"polluted":"yes"},"safe":2}')]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 });
    const result = (await client.listOperations()) as unknown as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(result.safe).toBe(2);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("an invalid custom header name is refused before any request", async () => {
    const mock = scriptedFetch([]);
    const client = new MariaDBClient({
      fetch: mock.fetch,
      maxRetries: 0,
      headers: { "X Bad": "value" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid header name");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: concurrent dispatch", () => {
  test("twelve parallel requests stay independent and all carry the api-version", async () => {
    const urls: string[] = [];
    const fetch: FetchLike = async (input) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ value: [{ name: SERVER }] }), { status: 200 });
    };
    const client = new MariaDBClient({ fetch, token: "t", maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.listServers(SUBSCRIPTION)));
    expect(results).toHaveLength(12);
    expect(urls).toHaveLength(12);
    for (const url of urls) {
      expect(new URL(url).searchParams.get("api-version")).toBe("2018-06-01-preview");
    }
    for (const result of results) {
      expect(result.value?.[0]?.name).toBe(SERVER);
    }
  });

  test("a long path parameter is encoded and stays on the management host", async () => {
    const mock = scriptedFetch([reply({ name: SERVER })]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 });
    const longName = "s".repeat(500);
    await client.getServer(SUBSCRIPTION, RESOURCE_GROUP, longName);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.endsWith(`/servers/${longName}`)).toBe(true);
  });
});

describe("chaos: MCP body dispatch", () => {
  test("servers_update sends a PATCH with the parsed body", async () => {
    const mock = scriptedFetch([reply({ name: SERVER })]);
    const mcp = createMcpServer(new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("servers_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      body: { sku: { name: "B_Gen5_2", tier: "Basic" }, tags: { env: "chaos" } },
    });
    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      sku: { name: "B_Gen5_2", tier: "Basic" },
      tags: { env: "chaos" },
    });
  });

  test("a body is required for body tools and refused when absent", async () => {
    const mock = scriptedFetch([]);
    const mcp = createMcpServer(new MariaDBClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("servers_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });
});
