import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MockHttp, OAuthMock, json, requireBearer } from "./helpers";

const fast = { baseDelayMs: 1, maxDelayMs: 20 } as const;

describe("MCP chaos: validation", () => {
  test("missing required arguments return an error result without dispatching", async () => {
    const http = new MockHttp();
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch }));
    const result = await server.callTool("get_calendar", {});
    expect(result.isError).toBe(true);
    expect(http.count).toBe(0);
  });

  test("wrong primitive types are rejected by the Zod schema", async () => {
    const http = new MockHttp();
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch }));
    const result = await server.callTool("get_games", { year: "2023" });
    expect(result.isError).toBe(true);
    expect(http.count).toBe(0);
  });

  test("unknown keys are rejected by strict schemas", async () => {
    const http = new MockHttp();
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch }));
    const result = await server.callTool("get_venues", { extra: 1 });
    expect(result.isError).toBe(true);
    expect(http.count).toBe(0);
  });

  test("out-of-range values are rejected (week > 16, down > 4)", async () => {
    const http = new MockHttp();
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch }));
    expect((await server.callTool("get_plays", { year: 2023, week: 99 })).isError).toBe(true);
    expect((await server.callTool("get_predicted_points", { down: 9, distance: 10 })).isError).toBe(true);
    expect(http.count).toBe(0);
  });

  test("every tool schema rejects an unexpected key", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ __unexpected__: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP chaos: transport failures", () => {
  test("429 exhaustion is reported as a tool error with the status prefix", async () => {
    const http = new MockHttp().always(() => json({ message: "slow down" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 1 }));
    const result = await server.callTool("get_conferences", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(http.count).toBe(2);
  });

  test("503 exhaustion is reported as a tool error", async () => {
    const http = new MockHttp().always(() => json({ message: "down" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 0 }));
    const result = await server.callTool("get_play_types", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("malformed JSON is reported as a tool error", async () => {
    const http = new MockHttp().always(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch, maxRetries: 0 }));
    const result = await server.callTool("get_venues", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });

  test("a network failure is reported as a tool error", async () => {
    const http = new MockHttp().always(() => {
      throw new Error("ECONNREFUSED");
    });
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 0 }));
    const result = await server.callTool("get_venues", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("ECONNREFUSED");
  });

  test("an empty 204 body serializes as an empty text content block", async () => {
    const http = new MockHttp().always(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch: http.fetch, maxRetries: 0 }));
    const result = await server.callTool("get_play_types", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
  });
});

describe("MCP chaos: OAuth refresh race", () => {
  test("concurrent tool calls share one single-flight refresh", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always(requireBearer(oauth, "default", [{ id: 5 }]));
    const tools = createMcpTools(new OrchidClient({ fetch: http.fetch, tokens: oauth, ...fast }));
    const results = await Promise.all(
      Array.from({ length: 10 }, () => {
        const tool = tools.find((entry) => entry.name === "get_conferences");
        if (!tool) {
          throw new Error("get_conferences tool missing");
        }
        return tool.handler({});
      })
    );
    expect(results).toHaveLength(10);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(oauth.totalRefreshes()).toBe(1);
  });
});
