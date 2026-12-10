import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type Credentials, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function recordingFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toolByName(name: string, fetchImpl: FetchLike) {
  const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl }));
  const tool = tools.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool ${name} missing`);
  }
  return tool;
}

describe("redteam: SSRF and origin override", () => {
  test("locks every request to the configured origin and ignores host-like query keys", async () => {
    const { fetch, calls } = recordingFetch(() => json({ courses: [], total: 0 }));
    const client = new OrchidClient({ fetch });
    await client.listCourses({ region_codes: ["gb"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.theracingapi.com");
    expect(client.allowedOrigin).toBe("https://api.theracingapi.com");
    const hostile = client.buildUrl("/v1/courses", { host: "evil.test", region_codes: ["gb"] });
    expect(hostile.origin).toBe("https://api.theracingapi.com");
    expect(hostile.host).toBe("api.theracingapi.com");
  });

  test("rejects userinfo host override, scheme swap and attacker-controlled base URLs", () => {
    const userinfo = new OrchidClient({ baseUrl: "https://user:pass@api.theracingapi.com/" });
    expect(() => userinfo.buildUrl("/v1/courses")).toThrow("Host override");
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/v1/courses")).toThrow("Unsupported protocol");
    const pinned = new OrchidClient({ baseUrl: "https://api.theracingapi.com/" });
    expect(pinned.buildUrl("//evil.test/v1/courses").host).toBe("api.theracingapi.com");
    expect(pinned.buildUrl("//evil.test/v1/courses").origin).toBe("https://api.theracingapi.com");
  });
});

describe("redteam: path traversal", () => {
  test("neutralises ../ and encoded traversal in path parameters", async () => {
    const { fetch, calls } = recordingFetch(() => json({ race_id: "x", runners: [] }));
    const client = new OrchidClient({ fetch });
    await client.getResult("../../admin");
    await client.getResult("%2e%2e%2f%2e%2e%2fadmin");
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://api.theracingapi.com");
      expect(url.pathname.startsWith("/v1/results/")).toBe(true);
      expect(url.pathname).not.toContain("/admin");
      expect(url.pathname.split("/")).toHaveLength(4);
    }
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/results/..%2F..%2Fadmin");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/results/%252e%252e%252f%252e%252e%252fadmin");
  });

  test("rejects control characters and backslashes in path parameters before any request", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getResult("race\n1")).rejects.toThrow("Illegal character");
    await expect(client.getResult("race 1")).rejects.toThrow("Illegal character");
    await expect(client.getResult("..\\..\\admin")).rejects.toThrow("Illegal character");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__/constructor keys from query objects without polluting prototypes", async () => {
    const { fetch, calls } = recordingFetch(() => json({ courses: [], total: 0 }));
    const client = new OrchidClient({ fetch });
    const hostile: Record<string, unknown> = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"region_codes":["gb"]}'
    );
    await client.listCourses(hostile as { region_codes?: readonly string[] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
    expect(url.searchParams.getAll("region_codes")).toEqual(["gb"]);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("MCP handlers reject prototype-polluting input and leave Object.prototype clean", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => json({})).fetch }));
    const hostile: unknown = JSON.parse('{"name":"Frankel","__proto__":{"polluted":"yes"}}');
    const result = await server.callTool("search_horses", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers, header names and credentials", async () => {
    const { fetch, calls } = recordingFetch(() => json([]));
    const injectedHeader = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(injectedHeader.listRegions()).rejects.toThrow("Invalid CRLF sequence");
    const injectedName = new OrchidClient({ fetch, headers: { "X-Trace\r\nInjected": "1" } });
    await expect(injectedName.listRegions()).rejects.toThrow("Invalid CRLF sequence");
    expect(() => createClient({ username: "user\r\nX: 1", password: "pass" })).toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects oversized strings and arrays in strict Zod MCP schemas", async () => {
    const fetchImpl = recordingFetch(() => json({ search_results: [] })).fetch;
    const search = toolByName("search_horses", fetchImpl);
    const hugeName = await search.handler({ name: "a".repeat(100_000) });
    expect(hugeName.isError).toBe(true);
    const hugeList = await search.inputSchema.safeParse({ name: "ok", region: Array.from({ length: 5_000 }, () => "gb") });
    expect(hugeList.success).toBe(false);
    const listTool = toolByName("list_courses", fetchImpl);
    const tooMany = await listTool.handler({ region_codes: Array.from({ length: 500 }, () => "gb") });
    expect(tooMany.isError).toBe(true);
  });

  test("rejects deeply nested and oversized payloads before Zod walks the graph", async () => {
    const fetchImpl = recordingFetch(() => json({ search_results: [] })).fetch;
    const search = toolByName("search_horses", fetchImpl);
    let deep: unknown = { name: "Frankel" };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const deepResult = await search.handler(deep);
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("nesting too deep");
    const wide = await toolByName("list_courses", fetchImpl).handler({
      region_codes: Array.from({ length: 6_000 }, () => "gb"),
    });
    expect(wide.isError).toBe(true);
    expect(wide.content[0]?.text).toMatch(/nesting too deep|too large/);
  });

  test("rejects path separators inside id schemas", async () => {
    const fetchImpl = recordingFetch(() => json({})).fetch;
    const result = await toolByName("get_result", fetchImpl).handler({ race_id: "../../etc/passwd" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Path separators");
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redacts credentials and Basic tokens from surfaced error messages", async () => {
    const leakingFetch: FetchLike = () => Promise.reject(new Error("boom Basic dXNlcjpzM2NyZXQ= for user:s3cret"));
    const client = new OrchidClient({ fetch: leakingFetch, username: "user", password: "s3cret", maxRetries: 0 });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("s3cret");
    expect(message).not.toContain("dXNlcjpzM2NyZXQ=");
    expect(message).toContain("[REDACTED]");
  });

  test("ApiError messages never embed the Authorization header", async () => {
    const { fetch } = recordingFetch(() => json({ detail: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, username: "user", password: "s3cret", maxRetries: 0 });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("s3cret");
    expect(message).not.toContain("Basic");
    expect(message).toContain("HTTP 401");
  });

  test("concurrent requests share a single credential refresh (no OAuth race)", async () => {
    let refreshes = 0;
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshCredentials: async (): Promise<Credentials | null> => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return { username: "user", password: "pass" };
      },
    });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.listRegions()));
    expect(results).toHaveLength(12);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(12);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    }
  });

  test("concurrent refresh failures do not fire the refresh twice", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshCredentials: async (): Promise<Credentials | null> => {
        refreshes += 1;
        throw new Error("refresh failed");
      },
    });
    const settled = await Promise.allSettled([
      client.listRegions(),
      client.listRegions(),
      client.listRegions(),
    ]);
    expect(settled).toHaveLength(3);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("MCP_TOOLS catalogue stays complete while hostile tool names are rejected", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => json([])).fetch }));
    expect(MCP_TOOLS).toHaveLength(51);
    const result = await server.callTool("__proto__", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
