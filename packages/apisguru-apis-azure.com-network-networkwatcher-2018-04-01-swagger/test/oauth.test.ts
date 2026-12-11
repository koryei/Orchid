import { describe, expect, test } from "bun:test";
import { NetworkWatcherClient, type FetchLike } from "../src/client";
import { createSingleFlight } from "../src/guards";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const RG = "rg1";
const NW = "nw1";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface GatedAuthority {
  readonly fetch: FetchLike;
  readonly refreshToken: () => Promise<string>;
  readonly refreshes: () => number;
}

/**
 * A deterministic token authority. The refresh hook cannot resolve before
 * `expected` requests have reached the wire, so overlapping 401s are produced
 * by construction instead of by luck.
 */
function gatedAuthority(expected: number): GatedAuthority {
  let fetches = 0;
  let refreshes = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchImpl: FetchLike = async (_input, init) => {
    fetches += 1;
    if (fetches >= expected) {
      release();
    }
    const authorization = new Headers(init?.headers).get("Authorization");
    if (authorization === "Bearer stale") {
      return new Response("{}", { status: 401 });
    }
    return json({ value: [{ name: NW }] });
  };
  const refreshToken = async (): Promise<string> => {
    refreshes += 1;
    await gate;
    return `fresh-${refreshes}`;
  };
  return { fetch: fetchImpl, refreshToken, refreshes: () => refreshes };
}

describe("oauth: single-flight refresh races", () => {
  test("eight concurrent 401s trigger exactly one refresh", async () => {
    const authority = gatedAuthority(8);
    const client = new NetworkWatcherClient({
      fetch: authority.fetch,
      accessToken: "stale",
      refreshToken: authority.refreshToken,
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.networkWatchersListAll(SUB)));
    expect(results).toHaveLength(8);
    expect(authority.refreshes()).toBe(1);
  });

  test("a refreshed token is reused by every waiting request", async () => {
    const sent: (string | null)[] = [];
    const authority = gatedAuthority(3);
    const inner = authority.fetch;
    const fetchImpl: FetchLike = async (input, init) => {
      sent.push(new Headers(init?.headers).get("Authorization"));
      return inner(input, init);
    };
    const client = new NetworkWatcherClient({
      fetch: fetchImpl,
      accessToken: "stale",
      refreshToken: authority.refreshToken,
    });
    const results = await Promise.all([
      client.networkWatchersListAll(SUB),
      client.networkWatchersGet(SUB, RG, NW),
      client.packetCapturesList(SUB, RG, NW),
    ]);
    expect(results).toHaveLength(3);
    expect(authority.refreshes()).toBe(1);
    expect(sent.filter((value) => value === "Bearer fresh-1")).toHaveLength(3);
  });

  test("a 401 without a refresh hook surfaces as ApiError", async () => {
    const authority = gatedAuthority(1);
    const client = new NetworkWatcherClient({ fetch: authority.fetch, accessToken: "stale", maxRetries: 0 });
    const error = await client.networkWatchersListAll(SUB).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("each request refreshes at most once, so a permanently 401 endpoint terminates", async () => {
    let refreshes = 0;
    const fetchImpl: FetchLike = async () => new Response("{}", { status: 401 });
    const client = new NetworkWatcherClient({
      fetch: fetchImpl,
      accessToken: "stale",
      maxRetries: 5,
      refreshToken: async () => {
        refreshes += 1;
        return `fresh-${refreshes}`;
      },
    });
    await expect(client.networkWatchersListAll(SUB)).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(1);
  });

  test("a failed refresh propagates to every waiter and does not poison the next attempt", async () => {
    let attempts = 0;
    const refresh = createSingleFlight(async () => {
      attempts += 1;
      await delay(1);
      if (attempts === 1) {
        throw new Error("token endpoint down");
      }
      return "fresh";
    });
    const settled = await Promise.allSettled([refresh(), refresh()]);
    expect(settled.map((entry) => entry.status)).toEqual(["rejected", "rejected"]);
    expect(attempts).toBe(1);
    await expect(refresh()).resolves.toBe("fresh");
    expect(attempts).toBe(2);
  });

  test("a settled flight lets the next caller start a new refresh", async () => {
    let calls = 0;
    const refresh = createSingleFlight(async () => {
      calls += 1;
      await delay(1);
      return `token-${calls}`;
    });
    const [one, two] = await Promise.all([refresh(), refresh()]);
    expect(one).toBe("token-1");
    expect(two).toBe("token-1");
    await expect(refresh()).resolves.toBe("token-2");
    expect(calls).toBe(2);
  });

  test("the MCP server shares the single refresh across concurrent tools", async () => {
    const authority = gatedAuthority(4);
    const server = createMcpServer(
      new NetworkWatcherClient({
        fetch: authority.fetch,
        accessToken: "stale",
        refreshToken: authority.refreshToken,
      })
    );
    const results = await Promise.all([
      server.callTool("network_watchers_list_all", { subscriptionId: SUB }),
      server.callTool("network_watchers_list", { subscriptionId: SUB, resourceGroupName: RG }),
      server.callTool("connection_monitors_list", {
        subscriptionId: SUB,
        resourceGroupName: RG,
        networkWatcherName: NW,
      }),
      server.callTool("packet_captures_list", {
        subscriptionId: SUB,
        resourceGroupName: RG,
        networkWatcherName: NW,
      }),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(authority.refreshes()).toBe(1);
  });

  test("a stale token is replaced on the client before the retry", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      seen.push(authorization);
      if (authorization === "Bearer stale") {
        return new Response("{}", { status: 401 });
      }
      return json({ value: [] });
    };
    const client = new NetworkWatcherClient({
      fetch: fetchImpl,
      accessToken: "stale",
      refreshToken: async () => "fresh",
    });
    await client.networkWatchersListAll(SUB);
    expect(seen).toEqual(["Bearer stale", "Bearer fresh"]);
  });
});

describe("oauth: tool catalogue stays bound to the client", () => {
  test("tools built from a client share its transport", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({ value: [] });
    };
    const tools = createMcpTools(new NetworkWatcherClient({ fetch: fetchImpl }));
    const listAll = tools.find((tool) => tool.name === "network_watchers_list_all");
    if (listAll === undefined) {
      throw new Error("network_watchers_list_all tool missing");
    }
    await listAll.handler({ subscriptionId: SUB });
    await listAll.handler({ subscriptionId: SUB });
    expect(calls).toBe(2);
  });
});
