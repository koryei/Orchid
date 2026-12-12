import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpTools } from "../src/mcp.js";

const PATH_PARAM = /\{([^}]+)\}/g;

function paramsOf(path: string): string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => String(match[1]));
}

function fillPath(path: string): string {
  return path.replace(PATH_PARAM, "abc");
}

function minimalInput(path: string): Record<string, string> {
  const input: Record<string, string> = {};
  for (const name of paramsOf(path)) input[name] = "abc";
  return input;
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("endpoint table", () => {
  test("every SDK endpoint has exactly one MCP tool and every tool name is unique", () => {
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const matches = MCP_TOOLS.filter(
        (tool) => tool.method === endpoint.method && tool.path === endpoint.path
      );
      expect(matches.length).toBe(1);
      expect(matches[0]?.operationId).toBe(endpoint.operationId);
    }
  });

  test("schemas require every path parameter and reject unknown fields", () => {
    for (const tool of MCP_TOOLS) {
      if (paramsOf(tool.path).length > 0) {
        expect(tool.inputSchema.safeParse({}).success).toBe(false);
      }
      expect(tool.inputSchema.safeParse({ unexpectedField: 1 }).success).toBe(false);
    }
  });

  test("handlers dispatch every body-less operation to its documented path", async () => {
    const calls: string[] = [];
    const impl = async (input: RequestInfo | URL): Promise<Response> => {
      calls.push(String(input));
      return jsonResponse([]);
    };
    const tools = createMcpTools({ fetch: impl as unknown as typeof globalThis.fetch });
    const client = createClient({ fetch: impl as unknown as typeof globalThis.fetch });
    expect(client).toBeDefined();

    let dispatched = 0;
    for (const tool of tools) {
      const input = minimalInput(tool.path);
      if (!tool.inputSchema.safeParse(input).success) continue;
      calls.length = 0;
      await tool.handler(input);
      expect(calls.length).toBe(1);
      expect(new URL(calls[0] ?? "").pathname).toBe(`/face/v1.0${fillPath(tool.path)}`);
      dispatched++;
    }
    expect(dispatched).toBeGreaterThan(30);
  });

  test("path parameters are encoded per segment in multi-parameter routes", async () => {
    const calls: string[] = [];
    const impl = async (input: RequestInfo | URL): Promise<Response> => {
      calls.push(String(input));
      return jsonResponse({ persistedFaceId: "f1" });
    };
    const client = createClient({ fetch: impl as unknown as typeof globalThis.fetch });
    await client.getLargePersonGroupPersonFace("group-1", "person-1", "face-1");
    expect(new URL(calls[0] ?? "").pathname).toBe(
      "/face/v1.0/largepersongroups/group-1/persons/person-1/persistedfaces/face-1"
    );
  });

  test("undefined query values are omitted from the request url", async () => {
    const calls: string[] = [];
    const impl = async (input: RequestInfo | URL): Promise<Response> => {
      calls.push(String(input));
      return jsonResponse([]);
    };
    const client = createClient({ fetch: impl as unknown as typeof globalThis.fetch });
    await client.listPersonGroups({ start: undefined, top: 3 });
    const url = new URL(calls[0] ?? "");
    expect(url.searchParams.has("start")).toBe(false);
    expect(url.searchParams.get("top")).toBe("3");
  });
});
