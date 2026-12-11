import { describe, expect, test } from "bun:test";
import {
  DataLakeStorageClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(
  handler: (url: URL, call: number) => Response = () => new Response(null, { status: 200 })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** Captures the rejection reason of a promise without narrowing it to one type. */
async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error
  );
}

/** Builds hostile input the way an attacker would send it. */
function hostile(json: string): unknown {
  return JSON.parse(json) as unknown;
}

describe("redteam: SSRF and origin override", () => {
  test("path and query values cannot retarget the request origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new DataLakeStorageClient({ fetch, baseUrl: "https://account.dfs.core.windows.net" });
    await client.pathRead({ filesystem: "demo", path: "evil.example.com/secret" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://account.dfs.core.windows.net");
    expect(url.pathname).toBe("/demo/evil.example.com/secret");
    await client.filesystemList({ prefix: "https://attacker.example/steal" });
    expect(new URL(calls[1]?.url ?? "").origin).toBe("https://account.dfs.core.windows.net");
  });

  test("base URLs carrying credentials or a scheme-relative host are refused", () => {
    expect(() => createClient({ baseUrl: "https://user:secret@azure.local" })).toThrow(
      "credentials are not accepted"
    );
    expect(() => createClient({ baseUrl: "//attacker.example" })).toThrow("Invalid base URL");
    const ftp = new DataLakeStorageClient({ baseUrl: "ftp://azure.local" });
    expect(() => ftp.buildUrl("/")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are all refused", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new DataLakeStorageClient({ fetch });
    for (const path of [
      "../../etc/passwd",
      "data/%2e%2e/%2e%2e/secret",
      "data/..%2f..%2fsecret",
      "data%5c..%5csecret",
    ]) {
      const error = await rejection(client.pathRead({ filesystem: "demo", path }));
      expect(error instanceof Error).toBe(true);
    }
    const filesystemError = await rejection(
      client.filesystemGetProperties({ filesystem: "demo/.." })
    );
    expect(filesystemError instanceof Error).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("control characters and over-long path parameters are refused", async () => {
    const { fetch } = recordingFetch();
    const client = new DataLakeStorageClient({ fetch });
    const nul = await rejection(client.pathRead({ filesystem: "demo", path: "data/file\u0000.txt" }));
    expect(nul instanceof Error).toBe(true);
    const long = await rejection(client.pathRead({ filesystem: "demo", path: "a".repeat(4096) }));
    expect(long instanceof Error).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ / constructor payloads never reach the schema", async () => {
    const polluted = hostile('{"__proto__":{"isAdmin":true},"filesystem":"demo"}');
    const tool = MCP_TOOLS.find((entry) => entry.name === "filesystem_get_properties");
    if (!tool) {
      throw new Error("filesystem_get_properties tool missing");
    }
    const result = await tool.handler(polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution blocked");
    const empty = {};
    expect((empty as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("nested constructor.prototype payloads are refused by the server", async () => {
    const payload = hostile(
      '{"filesystem":"demo","path":"a","nested":{"constructor":{"prototype":{"polluted":1}}}}'
    );
    const result = await MCP_SERVER.callTool("path_read", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution blocked");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in an auth header is refused before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new DataLakeStorageClient({ fetch, accessToken: "good-token" });
    const error = await rejection(client.filesystemList({ xMsDate: "a\r\nX-Evil: 1" }));
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("control characters and malformed header names are refused", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new DataLakeStorageClient({ fetch });
    const control = await rejection(client.filesystemList({ clientRequestId: "id\u0007bell" }));
    expect(control instanceof Error).toBe(true);
    expect(() => new DataLakeStorageClient({ fetch, headers: { "X-Bad\r\nInjected": "1" } })).toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("oversized strings and deeply nested input are rejected quickly", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "filesystem_list");
    if (!tool) {
      throw new Error("filesystem_list tool missing");
    }
    const huge = await tool.handler({ prefix: "a".repeat(200_000) });
    expect(huge.isError).toBe(true);
    let deep = "{}";
    for (let level = 0; level < 500; level += 1) {
      deep = `{"a":${deep}}`;
    }
    const nested = await tool.handler(hostile(deep));
    expect(nested.isError).toBe(true);
    const started = Date.now();
    const adversarial = "a".repeat(50_000) + "!";
    const redos = await tool.handler({ prefix: adversarial });
    expect(redos.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("schemas cap numeric and string ranges instead of trusting them", () => {
    const list = MCP_TOOLS.find((entry) => entry.name === "filesystem_list");
    if (!list) {
      throw new Error("filesystem_list tool missing");
    }
    expect(list.inputSchema.safeParse({ maxResults: 10_000_000 }).success).toBe(false);
    expect(list.inputSchema.safeParse({ timeout: 0 }).success).toBe(false);
    const read = MCP_TOOLS.find((entry) => entry.name === "path_read");
    if (!read) {
      throw new Error("path_read tool missing");
    }
    expect(read.inputSchema.safeParse({ filesystem: "demo", path: "a".repeat(4096) }).success).toBe(
      false
    );
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the access token", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = recordingFetch(
      () => new Response(`{"error":{"code":"Secret ${secret}"}}`, { status: 403 })
    );
    const client = new DataLakeStorageClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await rejection(client.filesystemGetProperties({ filesystem: "demo" }));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("network failures are reported without the token", async () => {
    const secret = "another-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${secret}`);
    };
    const client = new DataLakeStorageClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 });
    const error = await rejection(client.filesystemList());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
    }
  });

  test("concurrent 401 responses trigger exactly one OAuth refresh", async () => {
    let refreshes = 0;
    let current = "expired-token";
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer expired-token") {
        return new Response("{}", { status: 401 });
      }
      return new Response(JSON.stringify({ filesystems: [] }), { status: 200 });
    };
    const client = new DataLakeStorageClient({
      fetch: fetchImpl,
      accessToken: current,
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        current = "fresh-token";
        return current;
      },
    });
    const results = await Promise.all([
      client.filesystemList(),
      client.filesystemList(),
      client.filesystemList(),
      client.filesystemList(),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
  });
});
