import { describe, expect, test } from "bun:test";
import { SecurityCenterClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { LOCATION, RG, SUBSCRIPTION } from "./constants";
import { always, createMock, json, sequence } from "./chaos-mock";

const LOCATIONS_INPUT = { subscriptionId: SUBSCRIPTION, ascLocation: LOCATION };

describe("chaos: MCP error surfaces", () => {
  test("a 429 storm ends as a bounded isError result, not a throw", async () => {
    const mock = createMock(always(json({ error: { message: "throttled" } }, 429, { "Retry-After": "0" })));
    const server = createMcpServer(
      new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await server.callTool("locations_get", LOCATIONS_INPUT);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(mock.count()).toBe(2);
  });

  test("a timeout is reported as a tool error", async () => {
    const mock = createMock(always({ kind: "hang" }));
    const server = createMcpServer(
      new SecurityCenterClient({ fetch: mock.fetch, timeoutMs: 15, maxRetries: 0 })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("malformed JSON from the service is a tool error, not a crash", async () => {
    const mock = createMock(always({ kind: "text", body: "}{" }));
    const server = createMcpServer(new SecurityCenterClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await server.callTool("alerts_list", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("the bearer token never appears in a tool error", async () => {
    const token = "mcp-secret-token-value";
    const mock = createMock(always(json({ error: { message: `bad token ${token}` } }, 400)));
    const server = createMcpServer(new SecurityCenterClient({ fetch: mock.fetch, token, maxRetries: 0 }));
    const result = await server.callTool("locations_get", LOCATIONS_INPUT);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });

  test("schema validation rejects hostile input before any request", async () => {
    const mock = createMock(always(json({})));
    const server = createMcpServer(new SecurityCenterClient({ fetch: mock.fetch }));
    const cases: [string, unknown][] = [
      ["locations_get", { subscriptionId: SUBSCRIPTION, ascLocation: "../etc" }],
      ["locations_get", { subscriptionId: SUBSCRIPTION, ascLocation: "" }],
      [
        "alerts_update_subscription_level_alert_state",
        {
          subscriptionId: SUBSCRIPTION,
          ascLocation: LOCATION,
          alertName: "a",
          alertUpdateActionType: "Drop",
        },
      ],
      ["alerts_list", { subscriptionId: SUBSCRIPTION, extra: 1 }],
    ];
    for (const [name, input] of cases) {
      const result = await server.callTool(name, input);
      expect(result.isError).toBe(true);
    }
    expect(mock.count()).toBe(0);
  });
});

describe("chaos: MCP dispatch", () => {
  test("a 204 void operation returns a text result with no error flag", async () => {
    const mock = createMock(always({ kind: "empty", status: 204 }));
    const server = createMcpServer(new SecurityCenterClient({ fetch: mock.fetch }));
    const result = await server.callTool("tasks_update_resource_group_level_task_state", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      ascLocation: LOCATION,
      taskName: "task-1",
      taskUpdateActionType: "Resolve",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("every tool name is unique and no schema accepts an unknown key", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
    }
  });

  test("a tool survives a transient outage via retry", async () => {
    const mock = createMock(sequence(json({ message: "outage" }, 503), json({ value: [] })));
    const server = createMcpServer(
      new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 })
    );
    const result = await server.callTool("locations_list", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
  });
});

describe("chaos: stateful mock HTTP server", () => {
  test("a real Bun.serve endpoint drives the SDK through 502 then 200", async () => {
    let hits = 0;
    const server = Bun.serve({
      port: 0,
      fetch(request) {
        hits += 1;
        const url = new URL(request.url);
        if (url.pathname.endsWith("/alerts")) {
          if (hits === 1) {
            return new Response(JSON.stringify({ message: "bad gateway" }), {
              status: 502,
              headers: { "Content-Type": "application/json" },
            });
          }
          return Response.json({ value: [{ name: "alert-1" }] });
        }
        if (url.pathname.endsWith("/locations")) {
          return new Response(null, { status: 204 });
        }
        return new Response("{}", { status: 404 });
      },
    });
    try {
      const client = new SecurityCenterClient({
        baseUrl: `http://127.0.0.1:${server.port}`,
        baseDelayMs: 1,
        maxRetries: 2,
      });
      await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual({ value: [{ name: "alert-1" }] });
      expect(hits).toBe(2);
      await expect(client.locationsList(SUBSCRIPTION)).resolves.toBeUndefined();
      expect(hits).toBe(3);
    } finally {
      server.stop(true);
    }
  });
});
