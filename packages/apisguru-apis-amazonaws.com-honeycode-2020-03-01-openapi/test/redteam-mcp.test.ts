import { describe, expect, test } from "bun:test";
import { HoneycodeClient, type JsonObject } from "../src/client";
import { callTool, findTool, MCP_TOOLS } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET" });
    return new Response(JSON.stringify({ tables: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

const WORKBOOK = "11111111-2222-3333-4444-555555555555";

/** Builds hostile values without `any`, through JSON.parse. */
function hostile(json: string): JsonObject {
  return JSON.parse(json) as JsonObject;
}

describe("redteam: query parameter injection", () => {
  test("out-of-range and non-finite page sizes are refused before the request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new HoneycodeClient({ fetch });

    await expect(client.listTables({ workbookId: WORKBOOK, maxResults: 0 })).rejects.toThrow(
      /Invalid numeric value/
    );
    await expect(client.listTables({ workbookId: WORKBOOK, maxResults: 101 })).rejects.toThrow(
      /Invalid numeric value/
    );
    await expect(
      client.listTables({ workbookId: WORKBOOK, maxResults: Number.NaN })
    ).rejects.toThrow(/Invalid numeric value/);
    await expect(
      client.listTables({ workbookId: WORKBOOK, maxResults: Number.POSITIVE_INFINITY })
    ).rejects.toThrow(/Invalid numeric value/);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a pagination token cannot split the query string", async () => {
    const { fetch, calls } = mockFetch();
    const client = new HoneycodeClient({ fetch });

    await client.listTables({ workbookId: WORKBOOK, nextToken: "a\r\nX-Evil: 1" });
    expect(calls).toHaveLength(1);
    const url = calls[0]?.url ?? "";
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(new URL(url).searchParams.get("nextToken")).toBe("a\r\nX-Evil: 1");
  });

  test("prototype-polluting query keys are refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new HoneycodeClient({ fetch });
    const query = hostile('{"__proto__":"x"}');

    await expect(
      client.listTables({
        workbookId: WORKBOOK,
        maxResults: query.__proto__ as unknown as number,
      })
    ).rejects.toThrow(/Invalid numeric value/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: MCP handler error surface", () => {
  test("every tool rejects hostile input with a redacted message and no request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new HoneycodeClient({ fetch });
    const secret = "SuperSecretTokenValue1234567890";

    for (const tool of MCP_TOOLS) {
      const bad = hostile(`{"workbookId":"token=${secret}","tableId":"x","__proto__":{"a":1}}`);
      let caught: unknown;
      try {
        await callTool(tool.name, bad, client);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(Error);
      const message = caught instanceof Error ? caught.message : "";
      expect(message.includes(secret)).toBe(false);
      expect(message).toContain(tool.name);
    }
    expect(calls).toHaveLength(0);
  });

  test("an unknown tool name is redacted and never echoed raw", async () => {
    const secret = "SuperSecretTokenValue1234567890";
    await expect(callTool(`token=${secret}`, {})).rejects.toThrow(/Unknown MCP tool/);
    let caught: unknown;
    try {
      await callTool(`token=${secret}`, {});
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error ? caught.message.includes(secret) : true).toBe(false);
  });

  test("the import job URL schema refuses oversized URLs", () => {
    const tool = findTool("StartTableDataImportJob");
    const oversized = `https://example.com/${"a".repeat(9000)}`;
    const parsed = tool?.inputSchema.safeParse({
      workbookId: WORKBOOK,
      tableId: WORKBOOK,
      dataFormat: "DELIMITED_TEXT",
      importOptions: { delimitedTextOptions: { delimiter: "," } },
      clientRequestToken: "c".repeat(32),
      dataSource: { dataSourceConfig: { dataSourceUrl: oversized } },
    });
    expect(parsed?.success).toBe(false);
  });
});
