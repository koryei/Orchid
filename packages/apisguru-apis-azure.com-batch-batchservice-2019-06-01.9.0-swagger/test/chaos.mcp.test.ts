import { describe, expect, test } from "bun:test";
import { BatchClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/** MCP tool dispatch under hostile transport conditions. */

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("chaos: MCP dispatch under hostile transport", () => {
  test("retries inside a tool handler and reports success", async () => {
    let hits = 0;
    const fetchImpl: FetchLike = async () => {
      hits += 1;
      if (hits === 1) {
        return json({ code: "ServerBusy" }, 503);
      }
      return json({ value: [{ id: "pool-9" }] });
    };
    const tools = createMcpTools(new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", maxRetries: 2, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "pool_list");
    if (!tool) {
      throw new Error("pool_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200, data: { value: [{ id: "pool-9" }] } });
    expect(hits).toBe(2);
  });

  test("a timeout inside a tool handler becomes an error result", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
      });
    const server = createMcpServer(new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", timeoutMs: 20, maxRetries: 0 }));
    const result = await server.callTool("job_get", { jobId: "job-1" });
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeGreaterThan(0);
  });

  test("malformed JSON from a tool call is reported, not thrown", async () => {
    const fetchImpl: FetchLike = async () => new Response("{bad", { status: 200, headers: { "Content-Type": "application/json" } });
    const server = createMcpServer(new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", maxRetries: 0 }));
    const result = await server.callTool("pool_get", { poolId: "pool-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("an empty 204 from a delete tool is a successful envelope", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 204 });
    const server = createMcpServer(new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test" }));
    const result = await server.callTool("job_delete", { jobId: "job-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 204 });
  });

  test("429 exhausts retries and surfaces the status in the tool text", async () => {
    const fetchImpl: FetchLike = async () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" });
    const server = createMcpServer(new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("certificate_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("every body tool rejects prototype-polluted payloads before dispatch", () => {
    const tools = createMcpTools(new BatchClient({ baseUrl: "https://acct.test" }));
    const bodyTools = tools.filter((tool) => tool.method === "POST" || tool.method === "PUT" || tool.method === "PATCH");
    expect(bodyTools.length).toBeGreaterThan(0);
    for (const tool of bodyTools) {
      const pollute: unknown = JSON.parse('{"body":{"__proto__":{"polluted":true}}}');
      expect(tool.inputSchema.safeParse(pollute).success).toBe(false);
    }
  });

  test("parallel tool calls keep independent responses", async () => {
    let call = 0;
    const fetchImpl: FetchLike = async () => {
      call += 1;
      return json({ seq: call });
    };
    const server = createMcpServer(new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test" }));
    const results = await Promise.all(Array.from({ length: 5 }, () => server.callTool("pool_list", {})));
    const seqs = results.map((result) => JSON.parse(result.content[0]?.text ?? "{}").data.seq);
    expect(new Set(seqs).size).toBe(5);
  });
});
