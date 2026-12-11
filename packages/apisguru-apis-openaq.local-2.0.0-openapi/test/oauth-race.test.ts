import { describe, expect, test } from "bun:test";
import { OpenAQClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function countingFetch(): { fetch: FetchLike; auth: (string | null)[] } {
  const auth: (string | null)[] = [];
  const fetch: FetchLike = async (_input, init) => {
    auth.push(new Headers(init?.headers).get("Authorization"));
    return json({ meta: {} });
  };
  return { fetch, auth };
}

const SIMPLE_TOOLS = MCP_TOOLS.filter((tool) => !tool.path.includes("{")).slice(0, 3).map((tool) => tool.name);

describe("oauth: single-flight refresh", () => {
  test("concurrent calls trigger exactly one token exchange", async () => {
    let issued = 0;
    const { fetch } = countingFetch();
    const client = new OpenAQClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${issued}`;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.summary()));
    expect(issued).toBe(1);
    await expect(client.getToken()).resolves.toBe("token-1");
  });

  test("every request carries the same bearer after a race", async () => {
    const { fetch, auth } = countingFetch();
    const client = new OpenAQClient({
      fetch,
      tokenProvider: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "race-token";
      },
    });
    await Promise.all([client.ping(), client.models(), client.manufacturers(), client.summary()]);
    expect(auth).toEqual([
      "Bearer race-token",
      "Bearer race-token",
      "Bearer race-token",
      "Bearer race-token",
    ]);
  });

  test("invalidation during an in-flight refresh keeps the shared exchange", async () => {
    let issued = 0;
    const { fetch } = countingFetch();
    const client = new OpenAQClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 8));
        return `token-${issued}`;
      },
    });
    const first = client.summary();
    client.invalidateToken();
    const second = client.ping();
    await Promise.all([first, second]);
    await expect(client.getToken()).resolves.toBe("token-1");
    expect(issued).toBe(1);
  });

  test("a rejected refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const { fetch } = countingFetch();
    const client = new OpenAQClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh rejected");
        }
        return "recovered";
      },
    });
    await expect(client.ping()).rejects.toThrow("refresh rejected");
    await expect(client.ping()).resolves.toEqual({ meta: {} });
    expect(attempts).toBe(2);
  });

  test("concurrent callers all see the same refresh rejection", async () => {
    let attempts = 0;
    const { fetch } = countingFetch();
    const client = new OpenAQClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        throw new Error("idp down");
      },
    });
    const results = await Promise.allSettled([client.ping(), client.summary(), client.models()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("invalidated token is refreshed on the next request", async () => {
    let issued = 0;
    const { fetch, auth } = countingFetch();
    const client = new OpenAQClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.ping();
    client.invalidateToken();
    await client.ping();
    expect(auth).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("an empty token from the provider is rejected", async () => {
    const { fetch } = countingFetch();
    const client = new OpenAQClient({ fetch, tokenProvider: async () => "" });
    await expect(client.ping()).rejects.toThrow("Invalid token received from provider");
  });

  test("CRLF in a refreshed token is rejected before the request", async () => {
    const { fetch, auth } = countingFetch();
    const client = new OpenAQClient({ fetch, tokenProvider: async () => "ok\nX-Evil: 1" });
    await expect(client.ping()).rejects.toThrow("Invalid token received from provider");
    expect(auth).toHaveLength(0);
  });

  test("no token provider means no Authorization header", async () => {
    const { fetch, auth } = countingFetch();
    const client = new OpenAQClient({ fetch });
    await client.ping();
    expect(auth).toEqual([null]);
    await expect(client.getToken()).rejects.toThrow("No token provider configured");
  });

  test("MCP dispatch shares the single-flight refresh across tools", async () => {
    let issued = 0;
    const { fetch } = countingFetch();
    const server = createMcpServer(
      new OpenAQClient({
        fetch,
        tokenProvider: async () => {
          issued += 1;
          await new Promise((resolve) => setTimeout(resolve, 6));
          return "mcp-token";
        },
      })
    );
    expect(SIMPLE_TOOLS).toHaveLength(3);
    const results = await Promise.all(SIMPLE_TOOLS.map((name) => server.callTool(name, {})));
    expect(results.map((entry) => entry.isError)).toEqual([undefined, undefined, undefined]);
    expect(issued).toBe(1);
  });
});
