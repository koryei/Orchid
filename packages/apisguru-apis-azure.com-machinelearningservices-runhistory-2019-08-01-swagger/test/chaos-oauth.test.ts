import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, RunHistoryClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { HARDENED_MCP_SERVER } from "../src/safeServer";
import { EXPERIMENT, RUN, SCOPE, empty, json, startMock, type MockServer } from "./chaos-mock";

const servers: MockServer[] = [];
function mock(handler: Parameters<typeof startMock>[0]): MockServer {
  const server = startMock(handler);
  servers.push(server);
  return server;
}

afterAll(() => {
  for (const server of servers) {
    server.stop();
  }
});

function clientFor(server: MockServer, options: Record<string, unknown> = {}): RunHistoryClient {
  return new RunHistoryClient({
    baseUrl: server.baseUrl,
    token: "chaos-token",
    baseDelayMs: 1,
    maxRetries: 1,
    ...options,
  });
}

describe("chaos: malformed and empty payloads", () => {
  test("a truncated JSON 200 body is rejected as malformed", async () => {
    const server = mock(() => new Response('{"runId":"run-1","status":"Comp', { status: 200 }));
    const error = await clientFor(server)
      .getRun(SCOPE, EXPERIMENT, RUN)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("a malformed JSON error body is still surfaced with its HTTP status", async () => {
    const server = mock(() => new Response("<html>bad gateway</html>", { status: 502 }));
    const error = await clientFor(server, { maxRetries: 0 })
      .getRun(SCOPE, EXPERIMENT, RUN)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined for void endpoints", async () => {
    const server = mock(() => empty(204));
    const client = clientFor(server);
    await expect(client.batchPostMetrics(SCOPE, EXPERIMENT, RUN, { values: [{ name: "loss" }] })).resolves.toBeUndefined();
    await expect(client.postEvent(SCOPE, EXPERIMENT, RUN, { name: "event" })).resolves.toBeUndefined();
    expect(server.hitCount()).toBe(2);
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const server = mock(() => new Response(null, { status: 200 }));
    const result = await clientFor(server).getRunDetails(SCOPE, EXPERIMENT, RUN);
    expect(result).toBeUndefined();
  });

  test("a JSON null body is preserved as null", async () => {
    const server = mock(() => json(null));
    const result = await clientFor(server).getArtifactSasUri(SCOPE, EXPERIMENT, RUN, "outputs/model.pkl");
    expect(result).toBeNull();
  });

  test("an array body is returned untouched for paginated endpoints", async () => {
    const server = mock(() => json([]));
    const result = await clientFor(server).listArtifactsInContainer(SCOPE, EXPERIMENT, RUN);
    expect(result as unknown).toEqual([]);
  });
});

describe("chaos: stateful mock sequences", () => {
  test("a flapping endpoint (429, 503, ok) is absorbed by retries", async () => {
    const server = mock((_url, _request, call) => {
      if (call === 1) {
        return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      if (call === 2) {
        return json({ message: "unavailable" }, 503);
      }
      return json({ value: [{ name: EXPERIMENT }] });
    });
    const page = await clientFor(server, { maxRetries: 2 }).queryExperiments(SCOPE, { top: 1 });
    expect(page.value).toEqual([{ name: EXPERIMENT }]);
    expect(server.hitCount()).toBe(3);
    expect(server.recorded[2]?.method).toBe("POST");
    expect(JSON.parse(server.recorded[2]?.body ?? "{}")).toEqual({ top: 1 });
  });

  test("the mock is stateful: each consecutive request sees the previous one", async () => {
    const seen: string[] = [];
    const server = mock((url) => {
      seen.push(url.pathname);
      return json({ value: [], step: seen.length });
    });
    const client = clientFor(server);
    const first = await client.listArtifactsInContainer(SCOPE, EXPERIMENT, RUN);
    const second = await client.listArtifactsInPath(SCOPE, EXPERIMENT, RUN, "outputs", "next");
    expect(seen).toHaveLength(2);
    expect(seen[1]).toContain("/artifacts/path");
    const firstStep = (first as unknown as { step: number }).step;
    const secondStep = (second as unknown as { step: number }).step;
    expect(firstStep).toBe(1);
    expect(secondStep).toBe(2);
  });

  test("request bodies survive a retry unchanged", async () => {
    const server = mock((_url, _request, call) =>
      call === 1 ? json({ message: "down" }, 503) : json({ runId: RUN })
    );
    await clientFor(server).patchRun(SCOPE, EXPERIMENT, RUN, { runId: RUN, tags: { a: "b" } });
    expect(server.hitCount()).toBe(2);
    expect(server.recorded[0]?.body).toBe(server.recorded[1]?.body);
    expect(JSON.parse(server.recorded[1]?.body ?? "{}")).toEqual({ runId: RUN, tags: { a: "b" } });
  });
});

describe("chaos: OAuth token refresh races", () => {
  test("concurrent requests share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const server = mock(() => json({ runId: RUN }));
    const client = clientFor(server, {
      token: undefined,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.getRun(SCOPE, EXPERIMENT, RUN),
      client.getRun(SCOPE, EXPERIMENT, "run-2"),
      client.getRun(SCOPE, EXPERIMENT, "run-3"),
      client.getRun(SCOPE, EXPERIMENT, "run-4"),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
    expect(server.recorded.every((entry) => entry.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    let attempts = 0;
    const server = mock(() => json({ runId: RUN }));
    const client = clientFor(server, {
      token: undefined,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    const first = await client.getRun(SCOPE, EXPERIMENT, RUN).catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    const second = await client.getRun(SCOPE, EXPERIMENT, RUN);
    expect(second.runId).toBe(RUN);
    expect(attempts).toBe(2);
    expect(server.recorded[0]?.headers.get("Authorization")).toBe("Bearer token-ok");
  });

  test("a synchronous provider is resolved once, lazily", async () => {
    let calls = 0;
    const server = mock(() => json({ runId: RUN }));
    const client = clientFor(server, {
      token: undefined,
      getToken: () => {
        calls += 1;
        return "sync-token";
      },
    });
    expect(calls).toBe(0);
    await client.getRun(SCOPE, EXPERIMENT, RUN);
    await client.getRun(SCOPE, EXPERIMENT, RUN);
    expect(calls).toBe(1);
    expect(server.recorded[0]?.headers.get("Authorization")).toBe("Bearer sync-token");
  });

  test("invalidateToken forces a refresh on the next request", async () => {
    let calls = 0;
    const server = mock(() => json({ runId: RUN }));
    const client = clientFor(server, {
      token: undefined,
      getToken: () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await client.getRun(SCOPE, EXPERIMENT, RUN);
    client.invalidateToken();
    await client.getRun(SCOPE, EXPERIMENT, RUN);
    expect(calls).toBe(2);
    expect(server.recorded[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("an empty token from the provider is rejected", async () => {
    const server = mock(() => json({ runId: RUN }));
    const client = clientFor(server, { token: undefined, getToken: () => "" });
    await expect(client.getRun(SCOPE, EXPERIMENT, RUN)).rejects.toThrow("Token provider returned an empty token");
    expect(server.hitCount()).toBe(0);
  });

  test("concurrent 429 retries never mint a second token", async () => {
    let refreshes = 0;
    const throttled = new Set<number>();
    const server = mock((_url, _request, call) => {
      if (!throttled.has(call % 2)) {
        throttled.add(call % 2);
        return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      return json({ runId: RUN });
    });
    const client = clientFor(server, {
      token: undefined,
      maxRetries: 1,
      getToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getRun(SCOPE, EXPERIMENT, RUN), client.getRun(SCOPE, EXPERIMENT, "run-2")]);
    expect(refreshes).toBe(1);
    expect(new Set(server.recorded.map((entry) => entry.headers.get("Authorization"))).size).toBe(1);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a tool call reports a retryable outage as an error result", async () => {
    const server = mock(() => json({ message: "down" }, 503));
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.hitCount()).toBe(1);
  });

  test("a tool call recovers from a 429 and returns the payload", async () => {
    const server = mock((_url, _request, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ runId: RUN, status: "Completed" })
    );
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ runId: RUN, status: "Completed" });
    expect(server.hitCount()).toBe(2);
  });

  test("the hardened server scrubs the token from a chaos error", async () => {
    const server = mock(() => json({ message: "denied" }, 401));
    const mcp = createMcpServer(clientFor(server, { token: "super-secret-token", maxRetries: 0 }));
    const result = await mcp.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("super-secret-token");
    expect(HARDENED_MCP_SERVER.listTools().length).toBe(26);
  });

  test("a malformed body from the mock becomes a tool error, not a crash", async () => {
    const server = mock(() => new Response("{broken", { status: 200 }));
    const mcp = createMcpServer(clientFor(server, { maxRetries: 0 }));
    const result = await mcp.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
