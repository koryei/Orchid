import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, BloggerClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer, type ChaosServer } from "./chaos";

const servers: ChaosServer[] = [];

function serve(steps: Parameters<typeof startChaosServer>[0]): ChaosServer {
  const server = startChaosServer(steps);
  servers.push(server);
  return server;
}

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await server.stop();
  }
});

const blog = { id: "b_1", name: "Orchid", status: "LIVE" };

function clientFor(server: ChaosServer, extra: Record<string, unknown> = {}): BloggerClient {
  return new BloggerClient({
    baseUrl: server.url,
    maxRetries: 3,
    baseDelayMs: 1,
    timeoutMs: 400,
    fetch: globalThis.fetch,
    ...extra,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("recovers after a 429 that carries Retry-After", async () => {
    const server = serve([
      { kind: "json", body: { error: { message: "rate limited" } }, status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", body: blog },
    ]);
    const client = clientFor(server);
    const result = await client.blogsGet({ blogId: "b_1" });
    expect(result.name).toBe("Orchid");
    expect(server.requests).toHaveLength(2);
    expect(server.requests[1]?.path).toBe("/v3/blogs/b_1");
  });

  test("caps an absurd Retry-After so a hostile header cannot stall the client", async () => {
    const server = serve([
      { kind: "json", body: { error: "slow down" }, status: 429, headers: { "Retry-After": "86400" } },
      { kind: "json", body: blog },
    ]);
    const started = Date.now();
    const result = await clientFor(server).blogsGet({ blogId: "b_1" });
    expect(result.name).toBe("Orchid");
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("a 429 that never clears surfaces ApiError 429 with the parsed body", async () => {
    const server = serve([
      { kind: "json", body: { error: { message: "quota" } }, status: 429, headers: { "Retry-After": "0" } },
    ]);
    const error = await clientFor(server, { maxRetries: 2 })
      .blogsGet({ blogId: "b_1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { message: "quota" } });
    }
    expect(server.requests).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried and then succeeds`, async () => {
      const server = serve([
        { kind: "empty", status },
        { kind: "json", body: blog },
      ]);
      const result = await clientFor(server).blogsGet({ blogId: "b_1" });
      expect(result.id).toBe("b_1");
      expect(server.requests).toHaveLength(2);
    });
  }

  test("a flapping backend 503 -> 502 -> 504 -> 200 still resolves", async () => {
    const server = serve([
      { kind: "empty", status: 503 },
      { kind: "empty", status: 502 },
      { kind: "empty", status: 504 },
      { kind: "json", body: blog },
    ]);
    const result = await clientFor(server, { maxRetries: 3 }).blogsGet({ blogId: "b_1" });
    expect(result.name).toBe("Orchid");
    expect(server.requests).toHaveLength(4);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const server = serve([{ kind: "hang", delayMs: 1500 }]);
    const started = Date.now();
    const error = await clientFor(server, { maxRetries: 0, timeoutMs: 150 })
      .blogsGet({ blogId: "b_1" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1200);
  });

  test("an external AbortSignal cancels an in-flight request", async () => {
    const server = serve([{ kind: "hang", delayMs: 1500 }]);
    const controller = new AbortController();
    const pending = clientFor(server, { maxRetries: 0, timeoutMs: 5000 })
      .blogsGet({ blogId: "b_1" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 60);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is reported as a malformed payload", async () => {
    const server = serve([{ kind: "raw", status: 200, body: '{"items":[{"id":"b_1"' }]);
    await expect(clientFor(server, { maxRetries: 0 }).blogsGet({ blogId: "b_1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("HTML error pages on 500 keep the raw text as the error body", async () => {
    const server = serve([
      { kind: "raw", status: 500, body: "<html>boom</html>", headers: { "Content-Type": "text/html" } },
    ]);
    const error = await clientFor(server, { maxRetries: 0 })
      .blogsGet({ blogId: "b_1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("an empty 204 resolves to undefined for a write operation", async () => {
    const server = serve([{ kind: "empty", status: 204 }]);
    await expect(
      clientFor(server).postsDelete({ blogId: "b_1", postId: "p_1" })
    ).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = serve([{ kind: "empty", status: 200 }]);
    await expect(
      clientFor(server).commentsDelete({ blogId: "b_1", postId: "p_1", commentId: "c_1" })
    ).resolves.toBeUndefined();
  });
});

describe("chaos: OAuth refresh races", () => {
  function raceClient(
    server: ChaosServer,
    counter: { refreshes: number },
    failOnRefresh = 0
  ): BloggerClient {
    return clientFor(server, {
      getAccessToken: async (): Promise<string> => {
        counter.refreshes += 1;
        const issued = counter.refreshes;
        if (failOnRefresh > 0 && issued === failOnRefresh) {
          throw new Error("refresh failed Bearer leaked-token");
        }
        await Bun.sleep(10);
        return `token-${issued}`;
      },
    });
  }

  test("ten concurrent calls perform exactly one refresh", async () => {
    const server = serve([{ kind: "json", body: blog }]);
    const counter = { refreshes: 0 };
    const client = raceClient(server, counter);
    await Promise.all(
      Array.from({ length: 10 }, (_unused, index) => client.blogsGet({ blogId: `b_${index}` }))
    );
    expect(counter.refreshes).toBe(1);
    expect(server.requests).toHaveLength(10);
    expect(
      server.requests.every((request) => request.headers["authorization"] === "Bearer token-1")
    ).toBe(true);
  });

  test("a later call refreshes again once the single-flight window closes", async () => {
    const server = serve([{ kind: "json", body: blog }]);
    const counter = { refreshes: 0 };
    const client = raceClient(server, counter);
    await client.blogsGet({ blogId: "b_1" });
    await client.blogsGet({ blogId: "b_2" });
    expect(counter.refreshes).toBe(2);
    expect(server.requests[1]?.headers["authorization"]).toBe("Bearer token-2");
  });

  test("a failed refresh is shared by every waiter and never leaks the token", async () => {
    const server = serve([{ kind: "json", body: blog }]);
    const counter = { refreshes: 0 };
    const client = raceClient(server, counter, 1);
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        client.blogsGet({ blogId: "b_1" }).catch((err: unknown) => err)
      )
    );
    expect(counter.refreshes).toBe(1);
    expect(server.requests).toHaveLength(0);
    for (const result of results) {
      expect(result instanceof Error).toBe(true);
      if (result instanceof Error) {
        expect(result.message).not.toContain("leaked-token");
      }
    }
  });

  test("a refresh failure does not poison the next attempt", async () => {
    const server = serve([{ kind: "json", body: blog }]);
    const counter = { refreshes: 0 };
    const client = raceClient(server, counter, 1);
    await client.blogsGet({ blogId: "b_1" }).catch(() => undefined);
    const recovered = await client.blogsGet({ blogId: "b_1" });
    expect(recovered.id).toBe("b_1");
    expect(counter.refreshes).toBe(2);
    expect(server.requests[0]?.headers["authorization"]).toBe("Bearer token-2");
  });
});

describe("chaos: MCP server under a hostile transport", () => {
  test("a 429 storm becomes a single tool error result", async () => {
    const server = serve([
      { kind: "json", body: { error: "busy" }, status: 429, headers: { "Retry-After": "0" } },
    ]);
    const mcp = createMcpServer(clientFor(server, { maxRetries: 1 }));
    const result = await mcp.callTool("blogs_get", { blogId: "b_1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("malformed JSON from the backend is reported without throwing", async () => {
    const server = serve([{ kind: "raw", status: 200, body: "{oops" }]);
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("users_get", { userId: "u_1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});
