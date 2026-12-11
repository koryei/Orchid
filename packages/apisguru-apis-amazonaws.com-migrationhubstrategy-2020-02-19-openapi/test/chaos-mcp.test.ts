import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { SDK_ENDPOINTS } from "../src/client";
import { BASE, chaosClient, mockTransport, tokenHarness, withSingleFlightToken } from "./helpers/mock-http";

const JSON_HEADERS = { "Content-Type": "application/json" };

describe("chaos: MCP dispatch under failure", () => {
  test("a tool handler retries a 503 and returns the parsed payload", async () => {
    const transport = mockTransport((_call, index) =>
      index === 0 ? { status: 503 } : { body: JSON.stringify({ nextToken: "mcp-next" }), headers: JSON_HEADERS }
    );
    const client = chaosClient(transport, { maxRetries: 1 });

    const res = await callTool("ListCollectors", { maxResults: 3 }, client);

    expect((res as { nextToken?: string }).nextToken).toBe("mcp-next");
    expect(transport.calls).toHaveLength(2);
  });

  test("a tool handler surfaces a 429 API error after retries", async () => {
    const transport = mockTransport(() => ({ status: 429, headers: { "Retry-After": "0" } }));
    const client = chaosClient(transport, { maxRetries: 1 });

    await expect(callTool("GetPortfolioSummary", {}, client)).rejects.toThrow(/HTTP 429/);
    expect(transport.calls).toHaveLength(2);
  });

  test("schema validation failures never reach the network", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const client = chaosClient(transport);

    await expect(callTool("GetAssessment", { id: "not a valid id!" }, client)).rejects.toThrow();
    await expect(callTool("UpdateServerConfig", {}, client)).rejects.toThrow();
    await expect(callTool("StartAssessment", { assessmentTargets: "nope" }, client)).rejects.toThrow();
    expect(transport.calls).toHaveLength(0);
  });

  test("a tool handler treats an empty 204 as an empty object", async () => {
    const transport = mockTransport(() => ({ status: 204 }));
    const client = chaosClient(transport);

    const res = await callTool("StopAssessment", { assessmentId: "asm-1" }, client);

    expect(res).toEqual({});
  });

  test("a tool handler survives a malformed JSON success body", async () => {
    const transport = mockTransport(() => ({ status: 200, body: "{broken" }));
    const client = chaosClient(transport);

    const res = await callTool("GetLatestAssessmentId", {}, client);

    expect(res).toBe("{broken");
  });

  test("every MCP tool has a schema with safeParse and a callable handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(listTools().some((entry) => entry.name === tool.name)).toBe(true);
    }
  });

  test("path parameters are validated per tool", () => {
    expect(findTool("GetApplicationComponentDetails")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetApplicationComponentDetails")?.inputSchema.safeParse({
        applicationComponentId: "a".repeat(45),
      }).success
    ).toBe(false);
    expect(
      findTool("GetApplicationComponentDetails")?.inputSchema.safeParse({
        applicationComponentId: "cmp-1",
      }).success
    ).toBe(true);
    expect(findTool("GetImportFileTask")?.inputSchema.safeParse({ id: "  " }).success).toBe(false);
  });

  test("a tool dispatch goes through a single-flight authenticated transport", async () => {
    const harness = tokenHarness(15);
    const transport = mockTransport(() => ({ body: JSON.stringify({ id: "x" }), headers: JSON_HEADERS }));
    const authed = withSingleFlightToken(transport.fetch, harness.provider);
    const client = chaosClient({ fetch: authed, calls: transport.calls });

    await Promise.all([
      callTool("GetPortfolioSummary", {}, client),
      callTool("GetPortfolioPreferences", {}, client),
      callTool("GetLatestAssessmentId", {}, client),
    ]);

    expect(harness.calls).toBe(1);
    expect(transport.calls).toHaveLength(3);
    for (const call of transport.calls) {
      expect(call.headers.get("authorization")).toBe("Bearer token-1");
      expect(call.url.startsWith(BASE)).toBe(true);
    }
  });
});
