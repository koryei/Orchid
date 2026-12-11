import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createMcpServer } from "../src/index";
import { createChaosServer, messageOf, type ChaosServer } from "./mock-server";

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";

let server: ChaosServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function start(): ChaosServer {
  server = createChaosServer();
  return server;
}

function client(mock: ChaosServer, extra: { maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({ baseUrl: mock.url, subscriptionId: SUB, maxRetries: extra.maxRetries ?? 0, baseDelayMs: 1 });
}

describe("chaos: malformed payloads", () => {
  test("rejects malformed JSON in a 200 response", async () => {
    const mock = start();
    mock.script({ kind: "text", status: 200, body: '{"value": [1, 2', headers: { "Content-Type": "application/json" } });
    const caught = await messageOf(() => client(mock).operationsList());
    expect(caught).toContain("Malformed JSON");
  });

  test("keeps the raw text body of a failed non-JSON response", async () => {
    const mock = start();
    mock.script({ kind: "text", status: 400, body: "<html>bad request</html>" });
    let caught: unknown = null;
    try {
      await client(mock).operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(400);
    expect((caught as ApiError).body).toBe("<html>bad request</html>");
  });

  test("accepts an empty 204 body as undefined", async () => {
    const mock = start();
    mock.script({ kind: "empty", status: 204 });
    expect(await client(mock).accountsDelete({ resourceGroupName: "rg", accountName: "acct" })).toBeUndefined();
  });

  test("accepts a 200 with an empty body as undefined", async () => {
    const mock = start();
    mock.script({ kind: "empty", status: 200 });
    expect(await client(mock).accountsEnableKeyVault({ resourceGroupName: "rg", accountName: "acct" })).toBeUndefined();
  });

  test("parses a JSON string payload without reshaping it", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 200, body: "plain-string" });
    expect(await client(mock).operationsList()).toBe("plain-string" as unknown as Record<string, never>);
  });

  test("handles a multi-byte payload split across chunks", async () => {
    const payload = JSON.stringify({ name: "naïve-日本語-🚀".repeat(200) });
    const bytes = new TextEncoder().encode(payload);
    const mock = start();
    mock.script({
      kind: "json",
      status: 200,
      body: { name: "naïve-日本語-🚀".repeat(200) },
      headers: { "X-Byte-Length": String(bytes.length) },
    });
    const result = await client(mock).operationsList();
    expect((result as { name: string }).name).toBe("naïve-日本語-🚀".repeat(200));
  });

  test("surfaces a 500 with a JSON error envelope", async () => {
    const mock = start();
    mock.script({ kind: "json", status: 500, body: { error: { code: "InternalError", message: "boom" } } });
    let caught: unknown = null;
    try {
      await client(mock).operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).body).toEqual({ error: { code: "InternalError", message: "boom" } });
  });

  test("MCP handler reports a malformed upstream payload as an error result", async () => {
    const mock = start();
    mock.script({ kind: "text", status: 200, body: "{not-json" });
    const server2 = createMcpServer(client(mock));
    const result = await server2.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});
