import { afterEach, describe, expect, test } from "bun:test";
import { WorkSpacesWebClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { startChaosServer, type ChaosServer } from "./mock-server";

const portalArn =
  "arn:aws:workspaces-web:us-east-1:123456789012:portal/11111111-2222-3333-4444-555555555555";

let active: ChaosServer | null = null;

function chaos(steps: Parameters<typeof startChaosServer>[0]): ChaosServer {
  const server = startChaosServer(steps);
  active = server;
  return server;
}

function clientFor(server: ChaosServer, options: Partial<ClientOptions> = {}): WorkSpacesWebClient {
  return new WorkSpacesWebClient({
    fetch: server.fetch,
    baseUrl: server.url,
    maxRetries: 0,
    baseDelayMs: 1,
    timeoutMs: 1_000,
    ...options,
  });
}

function jsonFetch(payload: unknown): FetchLike {
  return async () =>
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

afterEach(async () => {
  if (active) {
    await active.close();
    active = null;
  }
});

describe("chaos: single-flight OAuth refresh", () => {
  test("concurrent requests share one in-flight refresh", async () => {
    const server = chaos([{ body: { tags: [] } }]);
    let refreshes = 0;
    const client = clientFor(server, {
      getAuthHeader: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listTagsForResource({ resourceArn: portalArn }),
      client.listTagsForResource({ resourceArn: portalArn }),
      client.listTagsForResource({ resourceArn: portalArn }),
    ]);
    expect(refreshes).toBe(1);
    expect(server.hits).toHaveLength(3);
    for (const hit of server.hits) {
      expect(hit.headers.get("Authorization")).toBe("token-1");
    }
  });

  test("sequential requests refresh again once the first refresh settled", async () => {
    const server = chaos([{ body: { tags: [] } }]);
    let refreshes = 0;
    const client = clientFor(server, {
      getAuthHeader: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listTagsForResource({ resourceArn: portalArn });
    await client.listTagsForResource({ resourceArn: portalArn });
    expect(refreshes).toBe(2);
  });

  test("a rejected refresh does not poison later requests", async () => {
    const server = chaos([{ body: { tags: [] } }, { body: { tags: [] } }]);
    let attempt = 0;
    const client = clientFor(server, {
      getAuthHeader: () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-token";
      },
    });
    await expect(client.listTagsForResource({ resourceArn: portalArn })).rejects.toThrow("refresh failed");
    await expect(client.listTagsForResource({ resourceArn: portalArn })).resolves.toEqual({ tags: [] });
    expect(attempt).toBe(2);
  });

  test("the refresh lock is released before the retry so the retry can refresh", async () => {
    const server = chaos([{ status: 503, body: {} }, { body: { tags: [] } }]);
    let refreshes = 0;
    const client = clientFor(server, {
      maxRetries: 1,
      getAuthHeader: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listTagsForResource({ resourceArn: portalArn });
    expect(refreshes).toBe(2);
    expect(server.hits).toHaveLength(2);
  });

  test("a caller without an auth hook sends no Authorization header", async () => {
    const server = chaos([{ body: { tags: [] } }]);
    await clientFor(server).listTagsForResource({ resourceArn: portalArn });
    expect(server.hits[0]?.headers.get("Authorization")).toBeNull();
  });

  test("MCP handlers share the same single-flight refresh", async () => {
    const server = chaos([{ body: { tags: [] } }]);
    let refreshes = 0;
    const tools = createMcpTools(
      clientFor(server, {
        getAuthHeader: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          return "shared-token";
        },
      })
    );
    const tool = tools.find((entry) => entry.name === "list_tags_for_resource");
    if (!tool) {
      throw new Error("list_tags_for_resource tool missing");
    }
    const results = await Promise.all([
      tool.handler({ resourceArn: portalArn }),
      tool.handler({ resourceArn: portalArn }),
    ]);
    expect(refreshes).toBe(1);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
  });
});

describe("chaos: MCP edge cases", () => {
  test("a hung upstream is reported as a tool error, not a crash", async () => {
    const server = chaos([{ delayMs: 300, body: { tags: [] } }]);
    const tools = createMcpTools(clientFor(server, { timeoutMs: 20 }));
    const tool = tools.find((entry) => entry.name === "list_tags_for_resource");
    if (!tool) {
      throw new Error("list_tags_for_resource tool missing");
    }
    const result = await tool.handler({ resourceArn: portalArn });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("a 429 exhaustion is reported with its HTTP status prefix", async () => {
    const server = chaos([{ status: 429, body: { __type: "TooManyRequestsException" } }]);
    const server429 = createMcpServer(clientFor(server, { maxRetries: 1 }));
    const result = await server429.callTool("list_portals", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(result.content[0]?.text).toContain("TooManyRequestsException");
  });

  test("an empty 204 body becomes an ok tool result", async () => {
    const server = chaos([{ status: 204 }]);
    const result = await createMcpServer(clientFor(server)).callTool("delete_portal", { portalArn });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("malformed JSON from upstream is reported as a tool error", async () => {
    const server = chaos([{ raw: "{oops" }]);
    const result = await createMcpServer(clientFor(server)).callTool("list_portals", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("tool errors are truncated and never leak credentials", async () => {
    const server = chaos([{ status: 403, body: { __type: "AccessDeniedException", message: "Bearer secret-token" } }]);
    const result = await createMcpServer(clientFor(server)).callTool("list_portals", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("secret-token");
    expect(result.content[0]?.text.length).toBeLessThanOrEqual(420);
  });

  test("every tool rejects an input that is not an object", async () => {
    const tools = createMcpTools(new WorkSpacesWebClient({ fetch: jsonFetch({}) }));
    for (const tool of tools) {
      expect(tool.inputSchema.safeParse("nope").success).toBe(false);
    }
  });
});
