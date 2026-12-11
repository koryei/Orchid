import { afterEach, describe, expect, test } from "bun:test";
import { CrossbarClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const live: { stop: () => void }[] = [];
const authSeen: (string | null)[] = [];

function mockServer(): string {
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      authSeen.push(request.headers.get("Authorization"));
      return new Response(JSON.stringify({ targets: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  live.push({ stop: () => server.stop(true) });
  return `http://127.0.0.1:${server.port}/Tools/crossbar`;
}

afterEach(() => {
  while (live.length > 0) live.pop()?.stop();
  authSeen.length = 0;
});

interface Deferred {
  promise: Promise<string>;
  resolve: (value: string) => void;
  reject: (reason: Error) => void;
}

function deferred(): Deferred {
  let resolve: (value: string) => void = () => {};
  let reject: (reason: Error) => void = () => {};
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("OAuth refresh: single-flight", () => {
  test("50 concurrent refresh calls share exactly one exchange", async () => {
    const client = new CrossbarClient({ fetch: async () => new Response("{}") });
    const pending = deferred();
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return pending.promise;
    };
    const calls = Array.from({ length: 50 }, () => client.refreshToken(exchange));
    expect(exchanges).toBe(1);
    pending.resolve("credential-1");
    const results = await Promise.all(calls);
    expect(exchanges).toBe(1);
    expect(new Set(results)).toEqual(new Set(["credential-1"]));
  });

  test("a refresh started after the first completes performs a new exchange", async () => {
    const client = new CrossbarClient({ fetch: async () => new Response("{}") });
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return Promise.resolve(`credential-${exchanges}`);
    };
    await expect(client.refreshToken(exchange)).resolves.toBe("credential-1");
    await expect(client.refreshToken(exchange)).resolves.toBe("credential-2");
    expect(exchanges).toBe(2);
  });

  test("a failed exchange releases the lock so the next call retries", async () => {
    const client = new CrossbarClient({ fetch: async () => new Response("{}") });
    let exchanges = 0;
    const flaky = (): Promise<string> => {
      exchanges += 1;
      return exchanges === 1 ? Promise.reject(new Error("token endpoint down")) : Promise.resolve("credential-2");
    };
    await expect(client.refreshToken(flaky)).rejects.toThrow("token endpoint down");
    await expect(client.refreshToken(flaky)).resolves.toBe("credential-2");
    expect(exchanges).toBe(2);
  });

  test("rejects an empty credential and stays usable afterwards", async () => {
    const client = new CrossbarClient({ fetch: async () => new Response("{}") });
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return Promise.resolve(exchanges === 1 ? "" : "credential-2");
    };
    await expect(client.refreshToken(exchange)).rejects.toThrow("empty credential");
    await expect(client.refreshToken(exchange)).resolves.toBe("credential-2");
  });

  test("rejects a non-string credential from a misbehaving exchange", async () => {
    const client = new CrossbarClient({ fetch: async () => new Response("{}") });
    const bad = (): Promise<string> => Promise.resolve(42 as unknown as string);
    await expect(client.refreshToken(bad)).rejects.toThrow("empty credential");
  });

  test("all concurrent callers observe the same rejection", async () => {
    const client = new CrossbarClient({ fetch: async () => new Response("{}") });
    const pending = deferred();
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return pending.promise;
    };
    const calls = [client.refreshToken(exchange), client.refreshToken(exchange), client.refreshToken(exchange)];
    pending.reject(new Error("refresh exploded"));
    const settled = await Promise.allSettled(calls);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(exchanges).toBe(1);
  });

  test("applies the refreshed credential to subsequent requests", async () => {
    const baseUrl = mockServer();
    const client = new CrossbarClient({ fetch: fetch, baseUrl, token: "stale-token" });
    await client.refreshToken(() => Promise.resolve("fresh-token"));
    await client.getTargets();
    expect(authSeen).toEqual(["Bearer fresh-token"]);
  });

  test("keeps the stale credential when the refresh fails", async () => {
    const baseUrl = mockServer();
    const client = new CrossbarClient({ fetch: fetch, baseUrl, token: "stale-token" });
    await expect(client.refreshToken(() => Promise.reject(new Error("nope")))).rejects.toThrow("nope");
    await client.getTargets();
    expect(authSeen).toEqual(["Bearer stale-token"]);
  });

  test("a refresh during in-flight requests does not corrupt their headers", async () => {
    const baseUrl = mockServer();
    const client = new CrossbarClient({ fetch: fetch, baseUrl, token: "token-a" });
    const inFlight = client.getTargets();
    await client.refreshToken(() => Promise.resolve("token-b"));
    await inFlight;
    await client.getTargets();
    expect(authSeen).toEqual(["Bearer token-a", "Bearer token-b"]);
  });
});

describe("OAuth refresh: MCP integration", () => {
  test("MCP tool calls keep working across a concurrent refresh", async () => {
    const baseUrl = mockServer();
    const client = new CrossbarClient({ fetch: fetch, baseUrl, token: "token-a" });
    const server = createMcpServer(client);
    const pending = deferred();
    let exchanges = 0;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return pending.promise;
    };
    const refreshes = [client.refreshToken(exchange), client.refreshToken(exchange)];
    const results = await Promise.all([
      server.callTool("get_chembl_targets", {}),
      server.callTool("get_chembl_targets", {}),
      server.callTool("get_chembl_targets", { accession: ["P12345"] }),
    ]);
    pending.resolve("token-b");
    await Promise.all(refreshes);
    expect(exchanges).toBe(1);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(authSeen.slice(0, 3).every((value) => value === "Bearer token-a")).toBe(true);
  });
});
