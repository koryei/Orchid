import { describe, expect, test } from "bun:test";
import { DEFAULT_API_KEY_HEADER, NflStatsClient } from "../src/client";
import { callTool } from "../src/mcp";
import { json, sequence, settle, statefulServer, text } from "./chaos-helpers";

/** Credential source that counts how many refreshes actually ran. */
function countingProvider(delayMs = 5): { provider: () => Promise<string>; refreshes: () => number } {
  let count = 0;
  return {
    refreshes: () => count,
    provider: async (): Promise<string> => {
      count += 1;
      const issued = count;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return `token-${issued}`;
    },
  };
}

describe("chaos: OAuth single-flight refresh", () => {
  test("24 concurrent requests trigger exactly one refresh", async () => {
    const { provider, refreshes } = countingProvider();
    const server = statefulServer(sequence(json([])));
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: provider });

    await Promise.all(Array.from({ length: 24 }, () => client.teams()));

    expect(refreshes()).toBe(1);
    expect(server.calls).toHaveLength(24);
    expect(new Set(server.calls.map((call) => call.headers.get(DEFAULT_API_KEY_HEADER)))).toEqual(new Set(["token-1"]));
  });

  test("sequential requests mint a fresh token per refresh window", async () => {
    const { provider, refreshes } = countingProvider(1);
    const server = statefulServer(sequence(json([])));
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: provider });

    await client.teams();
    await client.stadiums();

    expect(refreshes()).toBe(2);
    expect(server.calls[1]?.headers.get(DEFAULT_API_KEY_HEADER)).toBe("token-2");
  });

  test("a rejected refresh is not cached and the next request retries it", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint down");
      }
      return "token-ok";
    };
    const server = statefulServer(sequence(json([])));
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: provider });

    const failure = await settle(client.teams());
    expect(failure).toBeInstanceOf(Error);
    expect(server.calls).toHaveLength(0);

    expect(await client.teams()).toEqual([]);
    expect(attempts).toBe(2);
    expect(server.calls[0]?.headers.get(DEFAULT_API_KEY_HEADER)).toBe("token-ok");
  });

  test("concurrent callers all observe the same rejection", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      throw new Error("oauth unavailable");
    };
    const server = statefulServer(sequence(json([])));
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: provider });

    const results = await Promise.all(Array.from({ length: 8 }, () => settle(client.news())));

    expect(results.every((result) => result instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    expect(server.calls).toHaveLength(0);
  });

  test("the refreshed token is used for the query parameter too", async () => {
    const server = statefulServer(sequence(json([])));
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: async () => "token-q" });

    await client.schedules("2023");

    expect(new URL(server.calls[0]?.url ?? "").searchParams.get("key")).toBe("token-q");
  });

  test("a refresh racing with retries keeps a single token for every attempt", async () => {
    const { provider, refreshes } = countingProvider(2);
    const server = statefulServer(
      sequence(text("slow down", 429, { "Retry-After": "0" }), text("down", 503), json({ Week: 3 }))
    );
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 2 });

    expect(await client.currentWeek()).toEqual({ Week: 3 });
    expect(refreshes()).toBe(1);
    expect(server.calls).toHaveLength(3);
    expect(new Set(server.calls.map((call) => call.headers.get(DEFAULT_API_KEY_HEADER)))).toEqual(new Set(["token-1"]));
  });

  test("MCP tool dispatch shares the same single-flight credential", async () => {
    const { provider, refreshes } = countingProvider();
    const server = statefulServer(sequence(json({ ScoreID: 9 })));
    const client = new NflStatsClient({ fetch: server.fetch, tokenProvider: provider });

    const results = await Promise.all([
      callTool("ScoresByWeek", { season: "2023", week: "1" }, client),
      callTool("TeamsActive", {}, client),
      callTool("Stadiums", {}, client),
    ]);

    expect(results).toHaveLength(3);
    expect(refreshes()).toBe(1);
    expect(server.calls).toHaveLength(3);
  });

  test("a static api key is still used when no provider is configured", async () => {
    const server = statefulServer(sequence(json([])));
    const client = new NflStatsClient({ fetch: server.fetch, apiKey: "static-key" });

    await client.teams();

    expect(server.calls[0]?.headers.get(DEFAULT_API_KEY_HEADER)).toBe("static-key");
  });
});
