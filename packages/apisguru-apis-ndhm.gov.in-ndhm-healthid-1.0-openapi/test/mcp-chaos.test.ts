import { afterEach, describe, expect, test } from "bun:test";
import { HealthIdClient } from "../src/client";
import type { Route } from "../src/endpoints";
import { buildTool, createMcpServer, schemaFor } from "../src/mcp";
import { json, sequence, startMock, type MockHandle } from "./mock-server";

let handle: MockHandle | null = null;

afterEach(() => {
  handle?.stop();
  handle = null;
});

describe("MCP tools under chaos", () => {
  test("a retried 503 still yields a successful tool result", async () => {
    handle = startMock(sequence(() => json({}, 503), () => json([{ code: "1", name: "Jharkhand" }])));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl, baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("get_states_get", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"code":"1","name":"Jharkhand"}]');
    expect(handle.calls).toHaveLength(2);
  });

  test("an exhausted outage is reported as an error result with the status", async () => {
    handle = startMock(() => json({ message: "down" }, 503));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("get_cert_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a timeout is reported as an error result", async () => {
    handle = startMock(() => "hang");
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl, timeoutMs: 20, maxRetries: 0 }));
    const result = await server.callTool("get_account_get", {});
    expect(result.isError).toBe(true);
  });

  test("malformed JSON is passed through as text content", async () => {
    handle = startMock(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl }));
    const result = await server.callTool("get_cert_get", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{oops");
  });

  test("empty 204 renders as null text content", async () => {
    handle = startMock(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl }));
    const result = await server.callTool("delete_account_delete", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("invalid input is rejected before any HTTP call", async () => {
    handle = startMock(() => json({}));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl }));
    const missingState = await server.callTool("get_districts_get", {});
    expect(missingState.isError).toBe(true);
    const unknownKey = await server.callTool("get_cert_get", { bogus: 1 });
    expect(unknownKey.isError).toBe(true);
    expect(handle.calls).toHaveLength(0);
  });

  test("path parameters are derived into required schema fields", () => {
    handle = startMock(() => json({}));
    const synthetic: Route = {
      name: "getCert",
      method: "GET",
      path: "/v1/thing/{thingId}/child/{childId}",
      operationId: "syntheticUsingGET",
      args: "options",
    };
    const schema = schemaFor(synthetic);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ thingId: "a" }).success).toBe(false);
    expect(schema.safeParse({ thingId: "a", childId: "b" }).success).toBe(true);
    const tool = buildTool(new HealthIdClient({ baseUrl: handle.baseUrl }), synthetic);
    expect(tool.name).toBe("get_cert_get");
    expect(tool.inputSchema.safeParse({ childId: "b" }).success).toBe(false);
  });

  test("token headers flow from tool input to the request", async () => {
    handle = startMock(() => json({ tags: {} }));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl }));
    await server.callTool("get_tags_get", { token: "Bearer t", healthId: "demo@ndhm", acceptLanguage: "en-GB" });
    expect(handle.calls[0]?.headers.get("X-Token")).toBe("Bearer t");
    expect(handle.calls[0]?.headers.get("Health-ID")).toBe("demo@ndhm");
    expect(handle.calls[0]?.headers.get("Accept-Language")).toBe("en-GB");
  });

  test("CRLF injection through a tool header is rejected as a tool error", async () => {
    handle = startMock(() => json({}));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl }));
    const result = await server.callTool("get_cert_get", { token: "a\r\nX-Evil: 1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("CRLF");
    expect(handle.calls).toHaveLength(0);
  });

  test("a body tool forwards the JSON payload", async () => {
    handle = startMock(() => json({ txnId: "t-9" }));
    const server = createMcpServer(new HealthIdClient({ baseUrl: handle.baseUrl }));
    const result = await server.callTool("initiate_auth_post", { body: { authMethod: "PASSWORD" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ txnId: "t-9" });
    expect(JSON.parse(handle.calls[0]?.body ?? "{}")).toEqual({ authMethod: "PASSWORD" });
  });
});
