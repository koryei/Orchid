import { describe, expect, test } from "bun:test";
import { createMcpServer, createSecureMcpServer } from "../src/mcp";
import { chaosClient, withServer } from "./chaos-harness";

const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000002";

describe("chaos: MCP server under hostile transports", () => {
  test("tool handler recovers from a 429 then a 503", async () => {
    await withServer(
      [
        { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
        { kind: "json", status: 503, body: {} },
        { kind: "json", body: { sid: serviceSid, friendly_name: "Acme Chat" } },
      ],
      async (server) => {
        const serverMcp = createMcpServer(chaosClient(server));
        const result = await serverMcp.callTool("fetch_service", { Sid: serviceSid });
        expect(result.isError).toBeUndefined();
        expect(JSON.parse(result.content[0]?.text ?? "{}").friendly_name).toBe("Acme Chat");
        expect(server.hits()).toBe(3);
      }
    );
  });

  test("malformed JSON becomes an error result, not an exception", async () => {
    await withServer([{ kind: "text", body: "{{{", status: 200 }], async (server) => {
      const serverMcp = createMcpServer(chaosClient(server, { maxRetries: 0 }));
      const result = await serverMcp.callTool("list_message", { ServiceSid: serviceSid, ChannelSid: channelSid });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Malformed JSON response");
    });
  });

  test("an empty 204 delete returns an empty JSON object", async () => {
    await withServer([{ kind: "empty", status: 204 }], async (server) => {
      const serverMcp = createMcpServer(chaosClient(server));
      const result = await serverMcp.callTool("delete_user", { ServiceSid: serviceSid, Sid: "alice" });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("{}");
    });
  });

  test("timeouts surface as an error result", async () => {
    await withServer([{ kind: "hang", ms: 300 }], async (server) => {
      const serverMcp = createSecureMcpServer(chaosClient(server, { maxRetries: 0, timeoutMs: 30 }));
      const result = await serverMcp.callTool("fetch_service", { Sid: serviceSid });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.length).toBeGreaterThan(0);
    });
  });

  test("the hardened server redacts credentials from transport errors", async () => {
    await withServer([{ kind: "json", status: 401, body: { message: "denied" } }], async (server) => {
      const client = chaosClient(server, { maxRetries: 0, accountSid: "AC1", authToken: "top-secret-token" });
      const serverMcp = createSecureMcpServer(client);
      const result = await serverMcp.callTool("fetch_service", { Sid: serviceSid });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).not.toContain("top-secret-token");
      expect(result.content[0]?.text).toContain("401");
    });
  });
});
