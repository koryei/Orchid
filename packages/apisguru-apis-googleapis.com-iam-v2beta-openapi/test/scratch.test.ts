import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

function okJson(): Response {
  return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("resilience", () => {
  test("honours a numeric Retry-After header in seconds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("{}", { status: 429, headers: { "Retry-After": "0.001" } });
      }
      return okJson();
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1 });
    await expect(client.getOperation("operations/abc")).resolves.toEqual({});
    expect(calls).toBe(2);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const client = new OrchidClient({
      fetch: async () => okJson(),
      headers: { "X-Trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getOperation("operations/abc")).rejects.toThrow("CRLF");
  });

  test("rejects CRLF injection in the bearer token", async () => {
    const client = new OrchidClient({
      fetch: async () => okJson(),
      accessToken: "token\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.getOperation("operations/abc")).rejects.toThrow("CRLF");
  });

  test("times out a hanging request via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getOperation("operations/abc")).rejects.toThrow("timeout");
  });

  test("MCP server reports schema validation messages for bad path params", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => okJson() }));
    const result = await server.callTool("iam_policies_operations_get", { name: "" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });
});
