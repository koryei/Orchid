import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { IPS, SERVICES, json, statefulFetch } from "./helpers";

describe("OAuth single-flight refresh races", () => {
  function deferredProvider(): {
    provider: () => Promise<string>;
    release: (token: string) => void;
    calls: () => number;
  } {
    let calls = 0;
    let resolveGate: (token: string) => void = () => {};
    const gate = new Promise<string>((resolve) => {
      resolveGate = resolve;
    });
    return {
      provider: () => {
        calls += 1;
        return gate;
      },
      release: (token) => resolveGate(token),
      calls: () => calls,
    };
  }

  test("concurrent requests share a single token refresh", async () => {
    const gate = deferredProvider();
    const { fetch } = statefulFetch(() => json({ uptimeCheckIps: [] }));
    const client = new OrchidClient({ fetch, accessTokenProvider: gate.provider });
    const pending = Array.from({ length: 10 }, () => client.call("GET", IPS));
    expect(client.pendingRefreshes).toBe(1);
    gate.release("token-1");
    await Promise.all(pending);
    expect(gate.calls()).toBe(1);
    expect(client.pendingRefreshes).toBe(0);
  });

  test("refreshed token is cached for later calls", async () => {
    let calls = 0;
    const { fetch, calls: requests } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        calls += 1;
        return "token-cached";
      },
    });
    await client.call("GET", IPS);
    await client.call("GET", IPS);
    expect(calls).toBe(1);
    expect(requests[1]?.headers.get("Authorization")).toBe("Bearer token-cached");
  });

  test("invalidateAccessToken forces the next request to refresh", async () => {
    let calls = 0;
    const { fetch } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await client.call("GET", IPS);
    client.invalidateAccessToken();
    await client.call("GET", IPS);
    expect(calls).toBe(2);
  });

  test("401 response refreshes the token once and replays the request", async () => {
    let tokens = 0;
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 401 } }, 401) : json({ services: [{ name: "s1" }] })
    );
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        tokens += 1;
        return `token-${tokens}`;
      },
      maxRetries: 2,
    });
    const result = await client.call<{ services: { name: string }[] }>("GET", SERVICES);
    expect(result.services[0]?.name).toBe("s1");
    expect(tokens).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("failed refresh clears the in-flight promise so a later call can retry", async () => {
    let calls = 0;
    const { fetch } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("refresh denied");
        }
        return "token-2";
      },
    });
    await expect(client.call("GET", IPS)).rejects.toThrow("refresh denied");
    expect(client.pendingRefreshes).toBe(0);
    await client.call("GET", IPS);
    expect(calls).toBe(2);
  });

  test("concurrent callers all observe a failed refresh", async () => {
    let calls = 0;
    const { fetch } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        calls += 1;
        throw new Error("refresh offline");
      },
    });
    const results = await Promise.allSettled([
      client.call("GET", IPS),
      client.call("GET", IPS),
      client.call("GET", IPS),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toBe(1);
  });

  test("static accessToken bypasses the provider entirely", async () => {
    let calls = 0;
    const { fetch, calls: requests } = statefulFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessToken: "static-token",
      accessTokenProvider: () => {
        calls += 1;
        return "should-not-be-used";
      },
    });
    await client.call("GET", IPS);
    expect(calls).toBe(0);
    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("no provider and no token sends no Authorization header", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(await client.getAccessToken()).toBeUndefined();
    await client.call("GET", IPS);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("MCP chaos behaviours", () => {
  test("MCP tool retries a 503 and returns the recovered payload", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 503 } }, 503) : json({ uptimeCheckIps: [{ ipAddress: "8.8.8.8" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("uptime_check_ips_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"uptimeCheckIps":[{"ipAddress":"8.8.8.8"}]}');
    expect(calls).toHaveLength(2);
  });

  test("MCP tool reports exhausted 429 as an error result with the status prefix", async () => {
    const { fetch } = statefulFetch(() => json({ error: { code: 429 } }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("time_series_query", {
      name: "projects/p1",
      body: { query: "fetch uptime" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool reports a timeout as an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: hangingFetchLocal(), timeoutMs: 5, maxRetries: 0 })
    );
    const result = await server.callTool("services_list", { parent: "projects/p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = statefulFetch(() => new Response("{broken", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("services_list", { parent: "projects/p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("MCP tool serialises an empty 204 body as an empty object", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_level_objectives_delete", {
      name: "projects/p1/services/s1/serviceLevelObjectives/o1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("concurrent MCP calls share one OAuth refresh", async () => {
    let tokens = 0;
    const { fetch } = statefulFetch(() => json({ services: [] }));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        accessTokenProvider: async () => {
          tokens += 1;
          await Promise.resolve();
          return "shared-token";
        },
      })
    );
    await Promise.all([
      server.callTool("services_list", { parent: "projects/p1" }),
      server.callTool("services_list", { parent: "projects/p2" }),
      server.callTool("services_list", { parent: "projects/p3" }),
    ]);
    expect(tokens).toBe(1);
  });

  test("MCP schema rejects CRLF-injected resource names at the tool boundary", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_channels_send_verification_code", {
      name: "projects/p1/notificationChannels/c1\r\nX-Injected: 1",
    });
    expect(calls).toHaveLength(1);
    expect(result.isError).toBeUndefined();
    const forwarded = new URL(calls[0]?.url ?? "");
    expect(forwarded.pathname).toContain("%0D%0A");
  });

  test("unknown MCP tool names fail closed", async () => {
    const { fetch } = statefulFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("__proto__", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});

function hangingFetchLocal(): (input: string | URL | Request, init?: RequestInit) => Promise<Response> {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
}
