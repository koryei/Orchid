import { expect, test } from "bun:test";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { BatchClient } from "../src/client";

const calls: string[] = [];

const fetchStub = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const request = new Request(input, init);
  calls.push(`${request.method} ${new URL(request.url).pathname}`);
  const body = request.method === "HEAD" ? null : JSON.stringify({ ok: true });
  return Promise.resolve(new Response(body, { status: 200, headers: { "content-type": "application/json" } }));
};

test("every MCP tool handler executes against a mock Batch service", async () => {
  const server = createMcpServer(new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: fetchStub }));
  const failures: string[] = [];
  const executed: string[] = [];

  for (const tool of MCP_TOOLS) {
    const input: Record<string, unknown> = {};
    for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
      const key = match[1] ?? "";
      input[key] = key === "filePath" ? "wd/stdout.txt" : `sample-${key}`;
    }
    if (tool.inputSchema.safeParse({ ...input, body: {} }).success) {
      input.body = {};
    }
    const result = await server.callTool(tool.name, input);
    executed.push(`${tool.method} ${tool.path}`);
    if (result.isError) {
      failures.push(`${tool.operationId}: ${result.content[0]?.text ?? ""}`);
    }
  }

  expect(failures).toEqual([]);
  expect(executed.length).toBe(76);
  expect(calls.length).toBe(76);
});
