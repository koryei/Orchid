import { describe, expect, test } from "bun:test";
import { GkeHubClient } from "../src/client";
import { SingleFlightTokens } from "../src/auth";

const PROJECT = "projects/p1/locations/global";

interface Call {
  url: string;
  method: string;
  authorization: string | null;
}

function countingFetch(responder: (call: Call, index: number) => Response): {
  fetch: typeof globalThis.fetch;
  calls: Call[];
} {
  const calls: Call[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const call: Call = {
      url,
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("OAuth single-flight refresh", () => {
  test("concurrent 401s trigger exactly one refresh round-trip", async () => {
    let refreshes = 0;
    let token = "stale";
    const { fetch, calls } = countingFetch((call) => {
      if (call.authorization === "Bearer fresh") return json({ resources: [] });
      return json({ error: { code: 401 } }, 401);
    });
    const auth = new SingleFlightTokens({
      token: () => token,
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        token = "fresh";
        return token;
      },
    });
    const client = new GkeHubClient({ fetch, auth, maxRetries: 0 });

    const results = await Promise.all([
      client.listMemberships({ parent: PROJECT }),
      client.listScopes({ parent: PROJECT }),
      client.listFeatures({ parent: PROJECT }),
      client.listFleets({ parent: PROJECT }),
    ]);

    expect(refreshes).toBe(1);
    expect(results).toHaveLength(4);
    expect(calls.filter((call) => call.authorization === "Bearer fresh").length).toBe(4);
  });

  test("a failed refresh is shared by every waiter and cleared afterwards", async () => {
    let attempts = 0;
    const tokens = new SingleFlightTokens({
      token: () => "stale",
      refresh: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        throw new Error("refresh failed");
      },
    });

    const first = tokens.refresh();
    const second = tokens.refresh();
    expect(first === second).toBe(true);
    await expect(first).rejects.toThrow(/refresh failed/);
    await expect(second).rejects.toThrow(/refresh failed/);
    expect(attempts).toBe(1);

    await expect(tokens.refresh()).rejects.toThrow(/refresh failed/);
    expect(attempts).toBe(2);
  });

  test("current() prefers the latest refreshed token", async () => {
    let token = "old";
    const tokens = new SingleFlightTokens({
      token: () => token,
      refresh: async () => {
        token = "new";
        return token;
      },
    });

    expect(tokens.current()).toBe("old");
    expect(await tokens.refresh()).toBe("new");
    expect(tokens.current()).toBe("new");
  });

  test("get() joins an in-flight refresh instead of returning a stale token", async () => {
    let resolveRefresh: (value: string) => void = () => undefined;
    const tokens = new SingleFlightTokens({
      token: () => "stale",
      refresh: () =>
        new Promise<string>((resolve) => {
          resolveRefresh = resolve;
        }),
    });

    expect(tokens.current()).toBe("stale");
    const pending = tokens.refresh();
    const joined = tokens.get();
    resolveRefresh("fresh");

    expect(await pending).toBe("fresh");
    expect(await joined).toBe("fresh");
  });

  test("a second 401 after a refresh is not retried again", async () => {
    let refreshes = 0;
    const { fetch, calls } = countingFetch(() => json({ error: { code: 401 } }, 401));
    const client = new GkeHubClient({
      fetch,
      maxRetries: 0,
      auth: {
        get: async () => "token",
        refresh: async () => {
          refreshes += 1;
          return "token2";
        },
      },
    });

    await expect(client.listScopes({ parent: PROJECT })).rejects.toThrow(/HTTP 401/);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("401 without an auth provider is not retried", async () => {
    const { fetch, calls } = countingFetch(() => json({ error: { code: 401 } }, 401));
    const client = new GkeHubClient({ fetch, maxRetries: 2 });

    await expect(client.listScopes({ parent: PROJECT })).rejects.toThrow(/HTTP 401/);
    expect(calls).toHaveLength(1);
  });

  test("the token is attached as a bearer header when available", async () => {
    const { fetch, calls } = countingFetch(() => json({ scopes: [] }));
    const client = new GkeHubClient({
      fetch,
      auth: { get: async () => "abc", refresh: async () => "abc" },
    });

    await client.listScopes({ parent: PROJECT });

    expect(calls[0]?.authorization).toBe("Bearer abc");
  });
});

describe("stateful mock server", () => {
  test("a stateful sequence of failures converges to success", async () => {
    const queue = ["429", "503", "ok"];
    const { fetch, calls } = countingFetch(() => {
      const next = queue.shift() ?? "ok";
      if (next === "429") return new Response("slow", { status: 429, headers: { "Retry-After": "0" } });
      if (next === "503") return new Response("down", { status: 503 });
      return json({ scopes: [{ name: "s1" }] });
    });
    const client = new GkeHubClient({ fetch, maxRetries: 3 });

    const res = await client.listScopes({ parent: PROJECT });

    expect(res.scopes).toEqual([{ name: "s1" }]);
    expect(calls).toHaveLength(3);
  });

  test("each request carries its own method and path", async () => {
    const { fetch, calls } = countingFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await client.listScopes({ parent: PROJECT });
    await client.createScope({ parent: PROJECT }, { name: "s1" }, { query: { scopeId: "s1" } });
    await client.deleteRbacrolebinding({ name: `${PROJECT}/rbacrolebindings/r1` });

    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("scopeId")).toBe("s1");
  });
});
