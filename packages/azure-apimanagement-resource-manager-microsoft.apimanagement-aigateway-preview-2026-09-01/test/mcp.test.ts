import { describe, expect, test } from "bun:test";
import { createMcpServer } from "../src/mcp.js";

const SUB = "00000000-0000-0000-0000-000000000000";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: string[] } {
  const calls: string[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push(`${init?.method ?? "GET"} ${String(input)}`);
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("MCP server surface", () => {
  test("exposes one tool per spec operation with unique names", () => {
    const tools = createMcpServer();
    expect(tools.length).toBe(7);
    expect(new Set(tools.map((tool) => tool.name)).size).toBe(7);
    expect(new Set(tools.map((tool) => tool.operationId)).size).toBe(7);
  });

  test("operations_list handler returns the provider operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.ApiManagement/aigateways/read" }] })]);
    const tool = createMcpServer({ fetch: mock.fetch }).find((entry) => entry.name === "operations_list");
    if (!tool) throw new Error("operations_list tool missing");

    const parsed = tool.inputSchema.safeParse({ apiVersion: "2026-09-01-preview" });
    if (!parsed.success) throw new Error("operations_list input rejected");

    const result = (await tool.handler(parsed.data)) as { value?: { name?: string }[] };
    expect(result.value?.[0]?.name).toBe("Microsoft.ApiManagement/aigateways/read");
    expect(mock.calls[0]).toContain("api-version=2026-09-01-preview");
  });

  test("ai_gateway_list_by_subscription pages through the subscription collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [], nextLink: "https://next" })]);
    const tool = createMcpServer({ fetch: mock.fetch }).find(
      (entry) => entry.name === "ai_gateway_list_by_subscription",
    );
    if (!tool) throw new Error("list tool missing");

    const parsed = tool.inputSchema.safeParse({ subscriptionId: SUB });
    if (!parsed.success) throw new Error("list input rejected");

    const result = (await tool.handler(parsed.data)) as { nextLink?: string };
    expect(result.nextLink).toBe("https://next");
    expect(mock.calls[0]).toContain(`/subscriptions/${SUB}/providers/Microsoft.ApiManagement/aigateways`);
  });
});
