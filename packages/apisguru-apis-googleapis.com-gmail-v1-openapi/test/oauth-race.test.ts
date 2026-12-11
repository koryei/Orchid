import { describe, expect, it } from "bun:test";
import { OrchidClient, createMcpServer, type FetchLike } from "../src/index";

interface Call {
  readonly url: string;
  readonly authorization: string | null;
}

function recordingFetch(handler?: (call: Call, index: number) => Response): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const call: Call = {
      url: input instanceof URL ? input.toString() : String(input),
      authorization: new Headers(init?.headers).get("Authorization"),
    };
    calls.push(call);
    const index = calls.length - 1;
    if (handler) {
      return handler(call, index);
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchFn, calls };
}

function deferredProvider(tokens: readonly string[]): { provider: () => Promise<string>; issued: () => number } {
  let issued = 0;
  return {
    issued: () => issued,
    provider: async () => {
      const index = issued;
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return tokens[Math.min(index, tokens.length - 1)] ?? "token";
    },
  };
}

describe("OAuth refresh race: single-flight", () => {
  it("issues exactly one refresh for 32 concurrent requests", async () => {
    const { fetch, calls } = recordingFetch();
    const source = deferredProvider(["rotated-a"]);
    const client = new OrchidClient({ fetch, tokenProvider: source.provider });

    await Promise.all(Array.from({ length: 32 }, (_value, index) => client.messagesGet("me", `m${index}`)));

    expect(source.issued()).toBe(1);
    expect(calls).toHaveLength(32);
    for (const call of calls) {
      expect(call.authorization).toBe("Bearer rotated-a");
    }
  });

  it("refreshes again after the single-flight window closes", async () => {
    const { fetch, calls } = recordingFetch();
    const source = deferredProvider(["first", "second"]);
    const client = new OrchidClient({ fetch, tokenProvider: source.provider });

    await client.usersGetProfile("me");
    await client.usersGetProfile("me");

    expect(source.issued()).toBe(2);
    expect(calls.map((call) => call.authorization)).toEqual(["Bearer first", "Bearer second"]);
  });

  it("does not poison the cache when the token provider rejects", async () => {
    const { fetch } = recordingFetch();
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });

    const failing = await Promise.allSettled([client.usersGetProfile("me"), client.labelsList("me")]);
    expect(failing.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);

    const profile = await client.usersGetProfile("me");
    expect(profile).toBeDefined();
    expect(attempts).toBe(2);
  });

  it("uses a freshly rotated token on the retry attempt after a 429", async () => {
    const seen: (string | null)[] = [];
    const { fetch } = recordingFetch((_call, index) => {
      if (index === 0) {
        return new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } });
      }
      return new Response(JSON.stringify({ labels: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const wrapped: FetchLike = async (input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return fetch(input, init);
    };
    const source = deferredProvider(["token-1", "token-2"]);
    const client = new OrchidClient({ fetch: wrapped, tokenProvider: source.provider, baseDelayMs: 1 });

    await client.labelsList("me");
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  it("keeps token state per client instance", async () => {
    const first = deferredProvider(["client-a"]);
    const second = deferredProvider(["client-b"]);
    const a = new OrchidClient({ fetch: recordingFetch().fetch, tokenProvider: first.provider });
    const b = new OrchidClient({ fetch: recordingFetch().fetch, tokenProvider: second.provider });

    await Promise.all([a.usersGetProfile("me"), b.usersGetProfile("me")]);
    expect(first.issued()).toBe(1);
    expect(second.issued()).toBe(1);
  });
});

describe("OAuth refresh race: abort and timeout interactions", () => {
  it("aborts an in-flight request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by signal")), { once: true });
      });
    const client = new OrchidClient({ fetch: hanging, accessToken: "token", timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);

    await expect(client.usersGetProfile("me", { signal: controller.signal })).rejects.toBeDefined();
  });

  it("shares one refresh across a mixed success and timeout batch", async () => {
    let count = 0;
    const mixed: FetchLike = async (_input, init) => {
      count += 1;
      if (count % 2 === 0) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("timed out")), { once: true });
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const source = deferredProvider(["shared"]);
    const client = new OrchidClient({ fetch: mixed, tokenProvider: source.provider, timeoutMs: 20, maxRetries: 0 });

    const results = await Promise.allSettled([
      client.usersGetProfile("me"),
      client.labelsList("me"),
      client.threadsList("me"),
      client.draftsList("me"),
    ]);
    expect(results.filter((entry) => entry.status === "fulfilled").length).toBe(2);
    expect(source.issued()).toBe(1);
  });

  it("does not leak a refresh promise across MCP tool calls", async () => {
    const { fetch, calls } = recordingFetch();
    const source = deferredProvider(["mcp-token"]);
    const server = createMcpServer(new OrchidClient({ fetch, tokenProvider: source.provider }));

    const results = await Promise.all([
      server.callTool("gmail_users_getProfile", { userId: "me" }),
      server.callTool("gmail_users_labels_list", { userId: "me" }),
      server.callTool("gmail_users_threads_list", { userId: "me" }),
    ]);

    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(source.issued()).toBe(1);
    expect(calls.every((call) => call.authorization === "Bearer mcp-token")).toBe(true);
  });

  it("refreshes once per attempt when a retry follows a transient outage", async () => {
    let fetches = 0;
    const flaky: FetchLike = async () => {
      fetches += 1;
      if (fetches === 1) {
        return new Response("unavailable", { status: 503 });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const source = deferredProvider(["retry-token"]);
    const client = new OrchidClient({ fetch: flaky, tokenProvider: source.provider, baseDelayMs: 1, maxRetries: 2 });

    await client.usersGetProfile("me");
    expect(fetches).toBe(2);
    expect(source.issued()).toBe(2);
  });

  it("keeps a timeout from escaping as an unhandled rejection", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")), { once: true });
      });
    const client = new OrchidClient({ fetch: hanging, accessToken: "token", timeoutMs: 15, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.threadsList("me")).rejects.toBeDefined();
  });
});
