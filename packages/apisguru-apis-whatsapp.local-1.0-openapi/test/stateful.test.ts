import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { WhatsAppApiError, WhatsAppClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
import { startMockServer } from "./support/mock-server";

const mock = startMockServer();

function makeClient(extra: Record<string, unknown> = {}): WhatsAppClient {
  return new WhatsAppClient({
    baseUrl: mock.baseUrl,
    token: "state-token",
    maxRetries: 2,
    baseDelayMs: 5,
    maxRetryDelayMs: 1000,
    timeoutMs: 2000,
    ...extra,
  });
}

interface OkEnvelope {
  ok?: boolean;
}

beforeEach(() => {
  mock.reset();
});

afterAll(() => {
  mock.stop();
});

describe("stateful: scripted sequences", () => {
  test("503 then 502 then success", async () => {
    mock.state.scripts.set("/groups", ["503", "502"]);
    const groups = await makeClient().getAllGroups();
    expect(groups.ok).toBe(true);
    expect(mock.state.hits["GET /groups"]).toBe(3);
  });

  test("alternating outage and success on separate paths", async () => {
    mock.state.scripts.set("/health", ["504"]);
    mock.state.scripts.set("/support", ["429"]);
    const [health, support] = await Promise.all([makeClient().checkHealth(), makeClient().getSupportInfo()]);
    expect(health.ok).toBe(true);
    expect(support.ok).toBe(true);
    expect(mock.state.hits["GET /health"]).toBe(2);
    expect(mock.state.hits["GET /support"]).toBe(2);
  });

  test("a path keeps failing until the retries run out", async () => {
    mock.state.scripts.set("/metrics", ["503", "503", "503", "503"]);
    const err = await makeClient({ maxRetries: 1 })
      .getMetrics()
      .catch((caught: unknown) => caught);
    expect((err as WhatsAppApiError).status).toBe(503);
    expect(mock.state.hits["GET /metrics"]).toBe(2);
  });

  test("two clients share server state without interfering", async () => {
    mock.state.scripts.set("/groups", ["503"]);
    const [first, second] = await Promise.all([makeClient().getAllGroups(), makeClient().getAllGroups()]);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(mock.state.hits["GET /groups"]).toBe(3);
  });

  test("a retried POST is delivered more than once to the server", async () => {
    mock.state.scripts.set("/messages", ["502"]);
    const message = await makeClient().sendMessage({ to: "15551234567", type: "text", text: { body: "hi" } });
    expect(message.ok).toBe(true);
    expect(mock.state.hits["POST /messages"]).toBe(2);
    const expected = JSON.stringify({ to: "15551234567", type: "text", text: { body: "hi" } });
    expect(mock.state.bodies).toEqual([expected, expected]);
  });

  test("a request without retries hits the server exactly once", async () => {
    mock.state.scripts.set("/groups", ["503"]);
    await makeClient({ maxRetries: 0 })
      .getAllGroups()
      .catch(() => undefined);
    expect(mock.state.hits["GET /groups"]).toBe(1);
  });

  test("a 204 with no retries is not retried", async () => {
    mock.state.scripts.set("/media/m-9", ["empty"]);
    await makeClient().deleteMedia("m-9");
    expect(mock.state.hits["DELETE /media/m-9"]).toBe(1);
  });

  test("an MCP workflow chains two endpoints across one server", async () => {
    const client = makeClient();
    const created = (await callMcpTool("create_group", { subject: "ops" }, client)) as OkEnvelope;
    expect(created.ok).toBe(true);
    const info = (await callMcpTool("get_group_info", { GroupId: "g-1" }, client)) as OkEnvelope;
    expect(info.ok).toBe(true);
    expect(mock.state.hits["POST /groups"]).toBe(1);
    expect(mock.state.hits["GET /groups/g-1"]).toBe(1);
  });
});
