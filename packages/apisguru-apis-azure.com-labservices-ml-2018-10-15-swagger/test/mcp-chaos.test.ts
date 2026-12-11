import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ACCOUNT_PARAMS, ACCOUNT_RESOURCE, LAB_PARAMS, LAB_RESOURCE } from "./fixtures";
import { empty, json, rawText, startChaosServer, statefulFetch } from "./chaos";

describe("MCP chaos", () => {
  test("a retried 429 is transparent to the tool handler", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(ACCOUNT_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("lab_accounts_get", ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(ACCOUNT_RESOURCE.name);
    expect(calls).toHaveLength(2);
  });

  test("exhausted 503 retries are reported as an error result", async () => {
    const { fetch } = statefulFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("labs_get", LAB_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a malformed payload is reported instead of thrown", async () => {
    const { fetch } = statefulFetch(() => rawText("}{"));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("provider_operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("an empty 204 delete is reported as success", async () => {
    const { fetch } = statefulFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("lab_accounts_delete", ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("schema validation rejects hostile path parameters before dispatch", async () => {
    const { fetch, calls } = statefulFetch(() => json(LAB_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const bad of ["../escape", "a/b", "", "x".repeat(500)]) {
      const result = await server.callTool("labs_get", { ...LAB_PARAMS, labName: bad });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  test("tools stay usable against a live stateful socket", async () => {
    const server = startChaosServer([() => json(LAB_RESOURCE), () => empty(204)]);
    try {
      const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
      const got = await mcp.callTool("labs_get", LAB_PARAMS);
      expect(got.isError).toBeUndefined();
      const deleted = await mcp.callTool("labs_delete", LAB_PARAMS);
      expect(deleted.isError).toBeUndefined();
      expect(server.hits).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("every tool rejects unknown keys", () => {
    const server = createMcpServer(new OrchidClient({ fetch: statefulFetch(() => json({})).fetch }));
    for (const tool of server.tools) {
      const parsed = tool.inputSchema.safeParse({ __proto__polluted: true });
      expect(parsed.success).toBe(false);
    }
  });
});
