import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { createChaos, emptyScript, hangScript, jsonScript, textScript, type Chaos } from "./chaos-server";

const SUB = "00000000-0000-0000-0000-000000000000";
const chaos: Chaos = createChaos();

beforeEach(() => {
  chaos.reset();
});

afterAll(() => {
  chaos.stop();
});

function client(tokenProvider?: () => Promise<string>): OrchidClient {
  return new OrchidClient({
    baseUrl: chaos.baseUrl,
    subscriptionId: SUB,
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 500,
    tokenProvider,
  });
}

/** Deterministic promise gate so tests control when a refresh resolves. */
function gate(): { promise: Promise<void>; open: () => void } {
  let open: () => void = () => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

describe("chaos: single-flight OAuth refresh", () => {
  test("concurrent requests share one in-flight refresh", async () => {
    let refreshes = 0;
    const barrier = gate();
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await barrier.promise;
      return "shared-token";
    };
    chaos.script(jsonScript({ value: [] }), jsonScript({ value: [] }), jsonScript({ value: [] }));
    const shared = client(tokenProvider);
    const pending = Promise.all([
      shared.listOperations(),
      shared.listOperations(),
      shared.listOperations(),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 10));
    barrier.open();
    await pending;
    expect(refreshes).toBe(1);
    for (let index = 0; index < chaos.requestCount(); index += 1) {
      expect(chaos.requestAt(index).headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("sequential requests refresh again after the in-flight one settles", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    chaos.script(jsonScript({ value: [] }), jsonScript({ value: [] }));
    const sequential = client(tokenProvider);
    await sequential.listOperations();
    await sequential.listOperations();
    expect(refreshes).toBe(2);
    expect(chaos.requestAt(0).headers.get("Authorization")).toBe("Bearer token-1");
    expect(chaos.requestAt(1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a rejected refresh does not poison the next request", async () => {
    let attempts = 0;
    const tokenProvider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh exploded");
      }
      return "recovered-token";
    };
    chaos.script(jsonScript({ value: [] }));
    const recovering = client(tokenProvider);
    await expect(recovering.listOperations()).rejects.toThrow("refresh exploded");
    await expect(recovering.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(chaos.requestAt(0).headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("a refresh race with a shared failure keeps a clean state", async () => {
    let calls = 0;
    const barrier = gate();
    const tokenProvider = async (): Promise<string> => {
      calls += 1;
      await barrier.promise;
      throw new Error("shared refresh failed");
    };
    chaos.script(jsonScript({ value: [] }));
    const mixed = client(tokenProvider);
    const first = mixed.listOperations().catch((err: unknown) => err);
    const second = mixed.listOperations().catch((err: unknown) => err);
    await new Promise((resolve) => setTimeout(resolve, 10));
    barrier.open();
    const results = await Promise.all([first, second]);
    expect(calls).toBe(1);
    for (const result of results) {
      expect(result instanceof Error).toBe(true);
    }
    expect(chaos.requestCount()).toBe(0);
  });

  test("the auth header is absent when no token provider is configured", async () => {
    chaos.script(jsonScript({ value: [] }));
    await client().listOperations();
    expect(chaos.requestAt(0).headers.get("Authorization")).toBeNull();
  });
});

describe("chaos: MCP edge cases", () => {
  test("MCP handler surfaces a retried 503 as an error result", async () => {
    chaos.script(jsonScript({ error: { code: "Unavailable" } }, 503), jsonScript({ error: { code: "Unavailable" } }, 503));
    const server = createMcpServer(client());
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(chaos.requestCount()).toBe(2);
  });

  test("MCP handler reports a timeout as an error result", async () => {
    chaos.script(hangScript());
    const server = createMcpServer(
      new OrchidClient({ baseUrl: chaos.baseUrl, maxRetries: 0, timeoutMs: 40, baseDelayMs: 1 })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
  });

  test("MCP handler turns an empty 204 into an ok result", async () => {
    chaos.script(emptyScript(204));
    const server = createMcpServer(client());
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("MCP rejects invalid input before touching the network", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("policy_states_get_metadata", { scope: "" });
    expect(result.isError).toBe(true);
    expect(chaos.requestCount()).toBe(0);
  });

  test("every MCP tool has a strict schema and an executable handler", () => {
    const tools = createMcpTools(client());
    expect(tools.length).toBeGreaterThan(0);
    for (const tool of tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
    }
  });

  test("MCP metadata tool forwards the scope path to the mock server", async () => {
    chaos.script(textScript("<edmx:Edmx />", 200, { "Content-Type": "application/xml" }));
    const server = createMcpServer(client());
    const result = await server.callTool("policy_states_get_metadata", { scope: `subscriptions/${SUB}` });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("<edmx:Edmx />");
    expect(chaos.requestAt(0).pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.PolicyInsights/policyStates/$metadata`
    );
  });
});
