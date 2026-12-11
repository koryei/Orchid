import { describe, expect, test } from "bun:test";
import { FrontDoorClient, tokenSource, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FD = "frontDoor1";

interface Sentinel {
  readonly fetch: FetchLike;
  readonly urls: string[];
}

/** Fetch double that records every URL it is asked to contact. */
function recordingFetch(respond: () => Response = () => json({ value: [] })): Sentinel {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return respond();
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    (value) => value,
    (error: unknown) => error
  );
}

describe("red team: SSRF and origin override", () => {
  test("absolute and protocol-relative paths never leave the configured origin", () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/\\evil.test/x")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("https://evil.test/providers")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("http://evil.test/providers")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/providers/Microsoft.Network@evil.test")).toThrow("SSRF blocked");
    expect(sentinel.urls).toHaveLength(0);
  });

  test("credentials and CRLF in the base url or path are refused", () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/providers\r\nHost: evil.test")).toThrow("CRLF");
    expect(() => new FrontDoorClient({ baseUrl: "https://user:pass@evil.test" }).buildUrl("/x")).toThrow("SSRF blocked");
    expect(sentinel.urls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are all rejected", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    const vectors = ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fsecrets", "a%2Fb", "a\\b", "front%00door"];
    for (const frontDoorName of vectors) {
      const error = await capture(client.call("FrontDoors_Get", { params: { resourceGroupName: RG, frontDoorName } }));
      expect(error instanceof Error).toBe(true);
      if (error instanceof Error) {
        expect(error.message).toContain("Unsafe path parameter");
      }
    }
    expect(sentinel.urls).toHaveLength(0);
  });

  test("an oversized path parameter is refused", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    const error = await capture(
      client.call("FrontDoors_Get", { params: { resourceGroupName: RG, frontDoorName: "a".repeat(300) } })
    );
    expect(error instanceof Error).toBe(true);
    expect(sentinel.urls).toHaveLength(0);
  });

  test("legitimate names with dots and dashes still reach the API", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    await client.call("FrontDoors_Get", { params: { resourceGroupName: "rg.1", frontDoorName: "fd-west-1" } });
    expect(sentinel.urls[0]).toContain("/frontDoors/fd-west-1");
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ and constructor.prototype bodies are rejected before fetch", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    const vector = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":"yes"}}}}');
    await expect(
      client.call("FrontDoors_CreateOrUpdate", { params: { resourceGroupName: RG, frontDoorName: FD }, body: vector })
    ).rejects.toThrow("Prototype pollution");
    await expect(
      client.call("FrontDoors_CreateOrUpdate", { params: { resourceGroupName: RG, frontDoorName: FD }, body: nested })
    ).rejects.toThrow("Prototype pollution");
    expect(sentinel.urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys are rejected", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    await expect(client.call("FrontDoors_List", { query: JSON.parse('{"__proto__":"x"}') })).rejects.toThrow(
      "Prototype pollution"
    );
    expect(sentinel.urls).toHaveLength(0);
  });

  test("the MCP layer refuses a polluting tool payload", async () => {
    const sentinel = recordingFetch();
    const server = createMcpServer(new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB }));
    const result = await server.callTool(
      "front_doors_create_or_update",
      JSON.parse('{"resourceGroupName":"rg1","frontDoorName":"fd1","body":{"__proto__":{"polluted":"yes"}}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution");
    expect(sentinel.urls).toHaveLength(0);
  });
});

describe("red team: CRLF and header injection", () => {
  test("header names and values with CRLF or control characters are refused", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({
      fetch: sentinel.fetch,
      subscriptionId: SUB,
      headers: { "X-Test": "ok\r\nX-Evil: 1" },
    });
    await expect(client.call("FrontDoors_List")).rejects.toThrow("CRLF");

    const badName = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB, headers: { "Bad Name": "v" } });
    await expect(badName.call("FrontDoors_List")).rejects.toThrow("Invalid header name");
    expect(sentinel.urls).toHaveLength(0);
  });

  test("a token containing CRLF or a null byte is refused", async () => {
    const sentinel = recordingFetch();
    const crlf = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB, getToken: async () => "a\r\nb" });
    await expect(crlf.call("FrontDoors_List")).rejects.toThrow("CRLF");
    const nul = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB, getToken: async () => "a\u0000b" });
    await expect(nul.call("FrontDoors_List")).rejects.toThrow("CRLF");
    expect(sentinel.urls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused quickly", async () => {
    const sentinel = recordingFetch();
    const client = new FrontDoorClient({ fetch: sentinel.fetch, subscriptionId: SUB });
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    const started = performance.now();
    await expect(
      client.call("FrontDoors_CreateOrUpdate", { params: { resourceGroupName: RG, frontDoorName: FD }, body: deep })
    ).rejects.toThrow("nesting depth");
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(sentinel.urls).toHaveLength(0);
  });

  test("the MCP body schema rejects deep and oversized payloads", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Endpoints_PurgeContent");
    let deep: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const base = { resourceGroupName: RG, frontDoorName: FD };
    expect(tool?.inputSchema.safeParse({ ...base, body: deep }).success).toBe(false);
    const huge = { blob: "x".repeat(1_100_000) };
    const started = performance.now();
    expect(tool?.inputSchema.safeParse({ ...base, body: huge }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("a long adversarial path parameter is rejected by the schema in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "FrontDoors_Get");
    const evil = `${"a/".repeat(5000)}${"b".repeat(5000)}`;
    const started = performance.now();
    expect(tool?.inputSchema.safeParse({ resourceGroupName: RG, frontDoorName: evil }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const secret = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => json({ code: "Expired", message: `token ${secret} expired` }, 401);
    const client = new FrontDoorClient({
      fetch: fetchImpl,
      subscriptionId: SUB,
      maxRetries: 0,
      getToken: async () => secret,
    });
    const error = await capture(client.call("FrontDoors_List"));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("HTTP 401");
    }
    const server = createMcpServer(client);
    const result = await server.callTool("front_doors_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("a concurrent 401 storm triggers exactly one refresh", async () => {
    let loads = 0;
    let hits = 0;
    const fetchImpl: FetchLike = async () => {
      hits += 1;
      return hits <= 4 ? json({ code: "Expired" }, 401) : json({ value: [] });
    };
    const client = new FrontDoorClient({
      fetch: fetchImpl,
      subscriptionId: SUB,
      maxRetries: 0,
      getToken: async () => {
        loads += 1;
        return `race-${loads}`;
      },
    });
    const results = await Promise.allSettled([
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(loads).toBe(1);
    await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
    expect(loads).toBe(2);
  });

  test("tokenSource shares one load and a failed load is not cached", async () => {
    let loads = 0;
    const source = tokenSource(async () => {
      loads += 1;
      if (loads === 1) {
        throw new Error("token endpoint refused");
      }
      return `t${loads}`;
    });
    await expect(source.get()).rejects.toThrow("token endpoint refused");
    const [a, b] = await Promise.all([source.get(), source.get()]);
    expect([a, b]).toEqual(["t2", "t2"]);
    expect(loads).toBe(2);
  });
});
