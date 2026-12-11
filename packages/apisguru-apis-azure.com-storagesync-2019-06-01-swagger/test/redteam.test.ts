import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  type FetchLike,
  type SyncGroupCreateParameters,
} from "../src/client";
import { createMcpTools } from "../src/mcp";
import { sanitizeHeader, sanitizeQuery } from "../src/security";

interface Recorder {
  readonly fetch: FetchLike;
  readonly urls: URL[];
}

function recordingFetch(respond: (call: number) => Response): Recorder {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return respond(urls.length);
  };
  return { fetch: fetchImpl, urls };
}

function okJson(): Response {
  return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
}

const SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "sss",
  syncGroupName: "sg",
};

describe("redteam: SSRF and origin override", () => {
  test("blocks absolute URL host injection through path parameters", async () => {
    const recorder = recordingFetch(() => okJson());
    const client = new OrchidClient({ fetch: recorder.fetch, maxRetries: 0 });
    await expect(
      client.storageSyncServicesGet({
        subscriptionId: "https://evil.test/collect",
        resourceGroupName: "rg",
        storageSyncServiceName: "sss",
      })
    ).rejects.toThrow("Unsafe path parameter blocked");
    await expect(
      client.syncGroupsGet({ ...SCOPE, syncGroupName: "//evil.test/x" })
    ).rejects.toThrow("Unsafe path parameter blocked");
    expect(recorder.urls).toHaveLength(0);
  });

  test("blocks credential-bearing and non-HTTP base URLs", () => {
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => credentialed.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "URL credentials blocked"
    );
    const ftp = createClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => ftp.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("blocks raw, single and double encoded traversal in path parameters", async () => {
    const recorder = recordingFetch(() => okJson());
    const client = new OrchidClient({ fetch: recorder.fetch, maxRetries: 0 });
    const payloads = [
      "../../secrets",
      "%2e%2e%2fsecrets",
      "..%2Fsecrets",
      "%252e%252e%252fsecrets",
      "..\\secrets",
      "rg/../admin",
    ];
    for (const payload of payloads) {
      await expect(client.syncGroupsGet({ ...SCOPE, resourceGroupName: payload })).rejects.toThrow(
        "Unsafe path parameter blocked"
      );
    }
    expect(recorder.urls).toHaveLength(0);
  });

  test("still accepts ordinary resource names containing dots and slashes", async () => {
    const recorder = recordingFetch(() => okJson());
    const client = new OrchidClient({ fetch: recorder.fetch, maxRetries: 0 });
    await client.syncGroupsGet({ ...SCOPE, resourceGroupName: "rg.one/two" });
    expect(recorder.urls[0]?.pathname).toContain("/resourceGroups/rg.one%2Ftwo/");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in JSON bodies", async () => {
    const recorder = recordingFetch(() => okJson());
    const client = new OrchidClient({ fetch: recorder.fetch, maxRetries: 0 });
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as SyncGroupCreateParameters;
    await expect(client.syncGroupsCreate(SCOPE, polluted)).rejects.toThrow(
      "Prototype pollution blocked"
    );
    expect(Object.prototype.hasOwnProperty("polluted")).toBe(false);

    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}') as SyncGroupCreateParameters;
    await expect(client.syncGroupsCreate(SCOPE, nested)).rejects.toThrow(
      "Prototype pollution blocked"
    );
    expect(recorder.urls).toHaveLength(0);
  });

  test("rejects prototype pollution keys in query maps and keeps a null prototype", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.StorageSync/operations", query)).toThrow(
      "Prototype pollution blocked"
    );
    const safe = sanitizeQuery({ "api-version": "2019-06-01" });
    expect(Object.getPrototypeOf(safe)).toBeNull();
    expect(safe["api-version"]).toBe("2019-06-01");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("blocks CRLF sequences and Host overrides in custom and auth headers", async () => {
    const recorder = recordingFetch(() => okJson());
    const crlf = new OrchidClient({
      fetch: recorder.fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
    });
    await expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const host = new OrchidClient({ fetch: recorder.fetch, maxRetries: 0, headers: { Host: "evil.test" } });
    await expect(host.operationsList()).rejects.toThrow("Host header override blocked");

    const token = new OrchidClient({
      fetch: recorder.fetch,
      maxRetries: 0,
      accessToken: "abc\r\nX-Evil: 1",
    });
    await expect(token.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => sanitizeHeader("X-Bad Name", "v")).toThrow("Invalid header name");
    expect(recorder.urls).toHaveLength(0);

    const clean = new OrchidClient({ fetch: recorder.fetch, maxRetries: 0, headers: { "X-Trace": "safe" } });
    await expect(clean.operationsList()).resolves.toEqual({});
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds MCP schema string inputs in linear time", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch(() => okJson()).fetch }));
    const tool = tools.find((entry) => entry.name === "sync_groups_get");
    if (!tool) {
      throw new Error("sync_groups_get tool missing");
    }
    const started = Date.now();
    const pathological = "a/".repeat(256);
    const accepted = tool.inputSchema.safeParse({ ...SCOPE, subscriptionId: pathological });
    expect(accepted.success).toBe(true);
    const oversized = tool.inputSchema.safeParse({ ...SCOPE, subscriptionId: "a".repeat(4096) });
    expect(oversized.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("rejects deeply nested and oversized JSON bodies", async () => {
    const recorder = recordingFetch(() => okJson());
    const tools = createMcpTools(new OrchidClient({ fetch: recorder.fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "sync_groups_create");
    if (!tool) {
      throw new Error("sync_groups_create tool missing");
    }
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 40; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    const nested = await tool.handler({ ...SCOPE, body: deep });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("maximum depth");

    const huge = await tool.handler({ ...SCOPE, body: { blob: "x".repeat(40_000) } });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("payload too large");
    expect(recorder.urls).toHaveLength(0);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redacts bearer tokens from transport error messages", async () => {
    const token = "super-secret-token-value";
    const failing: FetchLike = async () => {
      throw new Error(`socket failed while sending Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("serializes concurrent OAuth refreshes into one in-flight request", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return "fresh-token";
    };
    const recorder = recordingFetch(() => okJson());
    const client = new OrchidClient({ fetch: recorder.fetch, tokenProvider: provider, maxRetries: 0 });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
    expect(recorder.urls).toHaveLength(4);
  });

  test("refreshes exactly once on 401 and never replays the stale token", async () => {
    let refreshes = 0;
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return seen.length === 1 ? new Response("{}", { status: 401 }) : okJson();
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.operationsList();
    expect(refreshes).toBe(2);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
  });
});
