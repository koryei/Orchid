import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface MockServer {
  readonly origin: string;
  readonly calls: Array<{ method: string; pathname: string; search: string }>;
  stop(): void;
}

function startServer(handler: (call: number) => Response): MockServer {
  const calls: Array<{ method: string; pathname: string; search: string }> = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const url = new URL(req.url);
      calls.push({ method: req.method, pathname: url.pathname, search: url.search });
      return handler(calls.length);
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

async function withServer(handler: (call: number) => Response, run: (server: MockServer) => Promise<void>): Promise<void> {
  const server = startServer(handler);
  try {
    await run(server);
  } finally {
    server.stop();
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("chaos: MCP dispatch under failure", () => {
  test("a 429 storm is retried inside a single tool call", async () => {
    await withServer(
      (call) => (call < 3 ? json({ message: "slow down" }, 429) : json({ enterprise: [{ id: "e1" }] })),
      async (server) => {
        const tools = createMcpTools(
          new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 3 })
        );
        const tool = tools.find((entry) => entry.operationId === "androidenterprise.enterprises.list");
        if (!tool) {
          throw new Error("enterprises list tool missing");
        }
        const result = await tool.handler({ query: { domain: "example.com" } });
        expect(result.isError).toBeUndefined();
        expect(result.content[0]?.text).toBe('{"enterprise":[{"id":"e1"}]}');
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("a 503 exhaustion becomes an isError result prefixed with the status", async () => {
    await withServer(
      () => json({ message: "down" }, 503),
      async (server) => {
        const tools = createMcpTools(new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 1 }));
        const tool = tools.find((entry) => entry.operationId === "androidenterprise.enterprises.get");
        if (!tool) {
          throw new Error("enterprises get tool missing");
        }
        const result = await tool.handler({ enterpriseId: "ent-1" });
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text.startsWith("503:")).toBe(true);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("an empty 204 payload is rendered as an empty object", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const tools = createMcpTools(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
        const tool = tools.find((entry) => entry.operationId === "androidenterprise.webapps.delete");
        if (!tool) {
          throw new Error("webapps delete tool missing");
        }
        const result = await tool.handler({ enterpriseId: "ent-1", webAppId: "web-1" });
        expect(result.isError).toBeUndefined();
        expect(result.content[0]?.text).toBe("{}");
        expect(server.calls[0]?.method).toBe("DELETE");
      }
    );
  });

  test("malformed JSON from the server is reported as a tool error", async () => {
    await withServer(
      () => new Response("{oops", { status: 200 }),
      async (server) => {
        const tools = createMcpTools(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
        const tool = tools.find((entry) => entry.operationId === "androidenterprise.enterprises.list");
        if (!tool) {
          throw new Error("enterprises list tool missing");
        }
        const result = await tool.handler({});
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text).toBe("Malformed JSON response");
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("invalid tool arguments never reach the network", async () => {
    await withServer(
      () => json({}),
      async (server) => {
        const tools = createMcpTools(new OrchidClient({ baseUrl: server.origin }));
        const tool = tools.find((entry) => entry.operationId === "androidenterprise.users.get");
        if (!tool) {
          throw new Error("users get tool missing");
        }
        for (const hostile of [
          {},
          { enterpriseId: "ent-1" },
          { enterpriseId: "ent-1", userId: "../admin" },
          { enterpriseId: "ent-1", userId: "user-1", extra: true },
          { enterpriseId: "ent-1", userId: "user-1", query: { q: "a".repeat(4096) } },
        ]) {
          const result = await tool.handler(hostile);
          expect(result.isError).toBe(true);
        }
        expect(server.calls).toHaveLength(0);
      }
    );
  });

  test("callTool routes every tool name to its own endpoint", async () => {
    await withServer(
      () => json({ ok: true }),
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
        await mcp.callTool("androidenterprise_enterprises_list", {});
        await mcp.callTool("androidenterprise_permissions_get", { permissionId: "p1" });
        await mcp.callTool("androidenterprise_webapps_get", { enterpriseId: "ent-1", webAppId: "web-1" });
        expect(server.calls.map((call) => call.pathname)).toEqual([
          "/androidenterprise/v1/enterprises",
          "/androidenterprise/v1/permissions/p1",
          "/androidenterprise/v1/enterprises/ent-1/webApps/web-1",
        ]);
      }
    );
  });

  test("callTool keeps working after an earlier tool failure", async () => {
    await withServer(
      (call) => (call === 1 ? json({ message: "denied" }, 403) : json({ ok: true })),
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
        const failed = await mcp.callTool("androidenterprise_enterprises_list", {});
        expect(failed.isError).toBe(true);
        const ok = await mcp.callTool("androidenterprise_enterprises_list", {});
        expect(ok.isError).toBeUndefined();
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("query parameters are forwarded through the MCP layer", async () => {
    await withServer(
      () => json({ product: [] }),
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
        await mcp.callTool("androidenterprise_products_list", {
          enterpriseId: "ent-1",
          query: { maxResults: 5, language: "en-US" },
        });
        const search = new URLSearchParams(server.calls[0]?.search ?? "");
        expect(search.get("maxResults")).toBe("5");
        expect(search.get("language")).toBe("en-US");
      }
    );
  });

  test("listTools stays stable after failures", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("network down");
    };
    const mcp = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const before = mcp.listTools().length;
    const result = await mcp.callTool("androidenterprise_enterprises_list", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools().length).toBe(before);
  });
});
