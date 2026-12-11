import { describe, expect, test } from "bun:test";
import { ApiError, LookoutVisionClient } from "../src/client";
import { TokenSource } from "../src/http";
import { createMcpServer } from "../src/mcp";
import { hang, jsonResponse, withServer } from "./mock-server";

const project = { projectName: "edge-project" };

describe("OAuth refresh race", () => {
  test("concurrent callers share exactly one provider invocation", async () => {
    let providerCalls = 0;
    const tokens = new TokenSource(async () => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `tok-${providerCalls}`;
    });
    const results = await Promise.all([
      tokens.get(),
      tokens.get(),
      tokens.get(),
      tokens.get(),
      tokens.get(),
    ]);
    expect(providerCalls).toBe(1);
    expect(new Set(results)).toEqual(new Set(["tok-1"]));
  });

  test("a refresh already in flight when the token is invalidated cannot repopulate the cache", async () => {
    let resolveFirst: (token: string) => void = () => undefined;
    let providerCalls = 0;
    const tokens = new TokenSource(() => {
      providerCalls += 1;
      if (providerCalls === 1) {
        return new Promise<string>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve(`tok-${providerCalls}`);
    });

    const stale = tokens.get();
    tokens.invalidate();
    const fresh = await tokens.get();
    expect(fresh).toBe("tok-2");

    resolveFirst("tok-1");
    await stale;
    await Promise.resolve();
    expect(await tokens.get()).toBe("tok-2");
    expect(providerCalls).toBe(2);
  });

  test("a rejected provider resets state so the next call retries", async () => {
    let providerCalls = 0;
    const tokens = new TokenSource(async () => {
      providerCalls += 1;
      if (providerCalls === 1) {
        throw new Error("refresh failed");
      }
      return "tok-ok";
    });
    await expect(tokens.get()).rejects.toThrow("refresh failed");
    await expect(tokens.get()).resolves.toBe("tok-ok");
    expect(providerCalls).toBe(2);
  });

  test("concurrent callers share one rejection", async () => {
    let providerCalls = 0;
    const tokens = new TokenSource(async () => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      throw new Error("denied");
    });
    const settled = await Promise.allSettled([tokens.get(), tokens.get(), tokens.get()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(providerCalls).toBe(1);
  });

  test("a 401 refreshes the token once and replays the request", async () => {
    const seen: (string | null)[] = [];
    let issued = 0;
    await withServer(
      (request) => {
        seen.push(request.headers.get("Authorization"));
        return seen.length === 1 ? jsonResponse({ message: "expired" }, 401) : jsonResponse({ Projects: [] });
      },
      async (server) => {
        const client = new LookoutVisionClient({
          baseUrl: server.url,
          baseDelayMs: 1,
          maxRetries: 2,
          tokenProvider: async () => {
            issued += 1;
            return `tok-${issued}`;
          },
        });
        await expect(client.listProjects()).resolves.toEqual({ Projects: [] });
        expect(issued).toBe(2);
        expect(seen).toEqual(["Bearer tok-1", "Bearer tok-2"]);
      }
    );
  });

  test("concurrent 401 responses converge on one refresh and never replay a stale token", async () => {
    let issued = 0;
    const seen: (string | null)[] = [];
    let rejected = 0;
    await withServer(
      (request) => {
        const auth = request.headers.get("Authorization");
        seen.push(auth);
        if (auth === "Bearer tok-1" && rejected < 2) {
          rejected += 1;
          return jsonResponse({ message: "expired" }, 401);
        }
        return jsonResponse({ Projects: [] });
      },
      async (server) => {
        const client = new LookoutVisionClient({
          baseUrl: server.url,
          baseDelayMs: 1,
          maxRetries: 2,
          tokenProvider: async () => {
            issued += 1;
            await new Promise((resolve) => setTimeout(resolve, 2));
            return `tok-${issued}`;
          },
        });
        await Promise.all([client.listProjects(), client.listProjects()]);
        expect(issued).toBe(2);
        expect(seen.filter((value) => value === "Bearer tok-1")).toHaveLength(2);
        expect(seen.filter((value) => value === "Bearer tok-2")).toHaveLength(2);
      }
    );
  });

  test("a 401 without a token provider is surfaced, not retried", async () => {
    await withServer(
      () => jsonResponse({ message: "unauthorized" }, 401),
      async (server) => {
        const client = new LookoutVisionClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 2 });
        const error = await client.listProjects().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(401);
        }
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("a refresh that fails surfaces the provider error", async () => {
    await withServer(
      () => jsonResponse({ message: "expired" }, 401),
      async (server) => {
        const client = new LookoutVisionClient({
          baseUrl: server.url,
          baseDelayMs: 1,
          maxRetries: 1,
          tokenProvider: async () => {
            throw new Error("refresh denied");
          },
        });
        await expect(client.listProjects()).rejects.toThrow("refresh denied");
      }
    );
  });

  test("the bearer token never appears in an ApiError message", async () => {
    await withServer(
      () => jsonResponse({ message: "boom" }, 500),
      async (server) => {
        const client = new LookoutVisionClient({
          baseUrl: server.url,
          maxRetries: 0,
          tokenProvider: async () => "tok-SECRET-123",
        });
        const error = await client.listProjects().catch((caught: unknown) => caught);
        expect(error instanceof Error).toBe(true);
        expect((error as Error).message.includes("SECRET")).toBe(false);
      }
    );
  });
});

describe("MCP chaos", () => {
  test("a tool reports an exhausted 429 as an error result with the status", async () => {
    await withServer(
      () => jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" }),
      async (server) => {
        const mcp = createMcpServer(
          new LookoutVisionClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 1 })
        );
        const result = await mcp.callTool("describe_project", project);
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text.startsWith("429:")).toBe(true);
      }
    );
  });

  test("a timeout inside a tool becomes an error result", async () => {
    await withServer(hang, async (server) => {
      const mcp = createMcpServer(
        new LookoutVisionClient({ baseUrl: server.url, timeoutMs: 25, maxRetries: 0 })
      );
      const result = await mcp.callTool("list_projects", {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.length).toBeGreaterThan(0);
    });
  });

  test("invalid input is rejected before any HTTP call", async () => {
    await withServer(
      () => jsonResponse({}),
      async (server) => {
        const mcp = createMcpServer(new LookoutVisionClient({ baseUrl: server.url }));
        const result = await mcp.callTool("describe_model", {
          projectName: "edge-project",
          modelVersion: "0",
        });
        expect(result.isError).toBe(true);
        expect(server.calls).toHaveLength(0);
      }
    );
  });
});
