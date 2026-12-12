import { describe, expect, test } from "bun:test";
import {
  DrsClient,
  SDK_ENDPOINTS,
  operationArgs,
  queryOf,
  runOperation,
} from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";
import type { JsonObject } from "../src/client";

interface RecordedCall {
  url: string;
  method: string;
}

function recordingFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      method: init?.method ?? "GET",
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const RESOURCE_ARN = "arn:aws:drs:us-east-1:123456789012:source-server/s-1234567890abcdef0";

describe("table-driven dispatch", () => {
  test("every endpoint row dispatches its own method and path prefix", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new DrsClient({ fetch });
    const input: JsonObject = { resourceArn: RESOURCE_ARN, maxResults: 5, nextToken: "t1" };

    for (const op of SDK_ENDPOINTS) {
      await runOperation(client, op, input);
    }

    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    SDK_ENDPOINTS.forEach((op, index) => {
      const call = calls[index];
      if (call === undefined) {
        throw new Error(`missing call for ${op.operationId}`);
      }
      expect(call.method).toBe(op.method);
      const literalPrefix = op.path.split("#")[0]?.split("{")[0] ?? "";
      expect(new URL(call.url).pathname.startsWith(literalPrefix)).toBe(true);
    });
  });

  test("path parameters are separated from the JSON body", () => {
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "TagResource");
    if (op === undefined) {
      throw new Error("TagResource endpoint missing");
    }
    const args = operationArgs(op, { resourceArn: RESOURCE_ARN, tags: { env: "prod" } });
    expect(args).toEqual([RESOURCE_ARN, { tags: { env: "prod" } }]);
  });

  test("tag keys travel as query parameters on UntagResource", () => {
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "UntagResource");
    if (op === undefined) {
      throw new Error("UntagResource endpoint missing");
    }
    expect(operationArgs(op, { resourceArn: RESOURCE_ARN, tagKeys: ["env", "owner"] })).toEqual([
      RESOURCE_ARN,
      ["env", "owner"],
    ]);
  });

  test("queryOf keeps only well typed pagination values", () => {
    expect(queryOf({ maxResults: 10, nextToken: "t", tagKeys: ["a", 1] })).toEqual({
      maxResults: 10,
      nextToken: "t",
      tagKeys: ["a", "1"],
    });
    expect(queryOf({ maxResults: {}, nextToken: 7 })).toEqual({});
  });

  test("every operation has exactly one MCP tool with a schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const op of SDK_ENDPOINTS) {
      const tool = findTool(op.operationId);
      expect(tool).toBeDefined();
      expect(tool?.method).toBe(op.method);
      expect(tool?.path).toBe(op.path);
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(typeof tool?.handler).toBe("function");
    }
  });
});
