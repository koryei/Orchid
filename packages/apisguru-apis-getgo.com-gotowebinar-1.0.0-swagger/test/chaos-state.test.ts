import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { hang, json, startMock, text, type MockServer } from "./chaos-mock";

let mock: MockServer | null = null;

function serve(handler: Parameters<typeof startMock>[0]): MockServer {
  mock = startMock(handler);
  return mock;
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

const WEBINAR = { organizerKey: 7, webinarKey: 555 };

describe("Stateful mock sequences", () => {
  test("a 429 -> 503 -> 200 sequence still resolves once", async () => {
    const server = serve((_req, hit) => {
      if (hit === 1) return json({ errorCode: "rate" }, 429, { "Retry-After": "0" });
      if (hit === 2) return json({ errorCode: "unavailable" }, 503);
      return json([{ sessionKey: 1 }]);
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getAllSessions(WEBINAR)).resolves.toEqual([{ sessionKey: 1 }]);
    expect(server.hits).toHaveLength(3);
  });

  test("each endpoint keeps its own hit counter", async () => {
    const server = serve((req) => (req.url.includes("/panelists") ? json([{ panelistId: 1 }]) : json({}, 503)));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.getPanelists(WEBINAR)).resolves.toEqual([{ panelistId: 1 }]);
    await expect(client.getCoorganizers(WEBINAR)).rejects.toThrow("HTTP 503");
    expect(server.hits.map((hit) => hit.path)).toEqual([
      "/G2W/rest/organizers/7/webinars/555/panelists",
      "/G2W/rest/organizers/7/webinars/555/coorganizers",
    ]);
  });

  test("POST bodies survive a retry after a 502", async () => {
    const bodies: string[] = [];
    const server = serve(async (req, hit) => {
      bodies.push(await req.text());
      return hit === 1 ? json({}, 502) : json({ webinarKey: "42" }, 201);
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const created = await client.createWebinar({ organizerKey: 7, body: { subject: "s", times: [{ startTime: "a" }] } });
    expect(created.webinarKey).toBe("42");
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toBe(bodies[1]);
    expect(JSON.parse(bodies[1] ?? "{}")).toEqual({ subject: "s", times: [{ startTime: "a" }] });
  });

  test("a 204 on a retried DELETE ends after one retry", async () => {
    const server = serve((_req, hit) => (hit === 1 ? json({}, 503) : new Response(null, { status: 204 })));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelWebinar(WEBINAR)).resolves.toBeUndefined();
    expect(server.hits).toHaveLength(2);
  });

  test("a hanging request followed by a healthy retry succeeds", async () => {
    const server = serve((_req, hit) => (hit === 1 ? hang() : json([])));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, timeoutMs: 25, maxRetries: 1 });
    await expect(client.getPanelists(WEBINAR)).resolves.toEqual([]);
    expect(server.hits).toHaveLength(2);
  });

  test("malformed JSON on a retryable status is retried as an outage", async () => {
    const server = serve((_req, hit) => (hit === 1 ? text("{broken", 502) : json([])));
    const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPanelists(WEBINAR)).resolves.toEqual([]);
    expect(server.hits).toHaveLength(2);
  });
});

describe("MCP tools under chaos", () => {
  test("a tool reports a 429 exhaustion as an error result", async () => {
    const server = serve(() => json({ errorCode: "rate" }, 429, { "Retry-After": "0" }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("list_panelists", WEBINAR);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(server.hits).toHaveLength(2);
  });

  test("a tool surfaces malformed JSON as an error result", async () => {
    const server = serve(() => text("{truncated"));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("list_panelists", WEBINAR);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a tool returns the ok marker for an empty 204", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("remove_panelist", { ...WEBINAR, panelistKey: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("a tool rejects a schema-invalid key before any HTTP call", async () => {
    const server = serve(() => json([]));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("list_panelists", { organizerKey: "", webinarKey: 1 });
    expect(result.isError).toBe(true);
    expect(server.hits).toHaveLength(0);
  });

  test("a tool validates nested bodies before dispatch", async () => {
    const server = serve(() => json({ webinarKey: "1" }, 201));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("create_webinar", { organizerKey: 7, body: { subject: "", times: [] } });
    expect(result.isError).toBe(true);
    expect(server.hits).toHaveLength(0);
  });

  test("every MCP tool has a schema that rejects an unknown key", () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl: "http://127.0.0.1:1/G2W/rest" }));
    for (const tool of mcp.listTools()) {
      expect(tool.inputSchema.safeParse({ bogus: 1 }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });
});
