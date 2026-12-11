/**
 * Chaos suite part 3: MCP tool dispatch under hostile responses, plus schema
 * edge cases that the generated tools must keep enforcing.
 */
import { describe, expect, test } from "bun:test";
import type { ZodTypeAny } from "zod";
import { AppSyncClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { jsonResponse, startMock, textResponse } from "./mock-server";

/** Field values reused across tool samples. */
const VALUES: Record<string, unknown> = {
  apiId: "a1",
  typeName: "Query",
  fieldName: "hello",
  functionId: "f1",
  domainName: "api.example.com",
  name: "demo",
  id: "k1",
  associationId: "assoc-1",
  sourceApiIdentifier: "s1",
  mergedApiIdentifier: "m1",
  resourceArn: "arn:aws:appsync:us-east-1:123456789012:apis/abcdefghijklmnopqrstuvwxyz",
  format: "SDL",
  tagKeys: ["k1"],
  tags: { team: "orchid" },
  type: "NONE",
  certificateArn: "arn:cert",
  dataSourceName: "ds",
  definition: "type Query { a: String }",
  authenticationType: "API_KEY",
  ttl: 60,
  apiCachingBehavior: "PER_RESOLVER_CACHING",
  runtime: { name: "APPSYNC_JS", runtimeVersion: "1.0.0" },
  code: "export function request() {}",
  context: "{}",
  template: "$util.toJson($ctx)",
  description: "chaos sample",
  nextToken: "tok",
  maxResults: 2,
};

/** Reads the field shape of a Zod object schema without narrowing to a type. */
function shapeOf(schema: ZodTypeAny): Record<string, ZodTypeAny> {
  const probe = schema as unknown as { shape?: Record<string, ZodTypeAny> };
  return probe.shape ?? {};
}

/** Builds a sample input containing exactly the fields the tool accepts. */
function sampleInput(name: string, schema: ZodTypeAny): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(shapeOf(schema))) {
    if (key === "name" && name.startsWith("CreateFunction")) {
      out[key] = "fn";
      continue;
    }
    if (key in VALUES) {
      out[key] = VALUES[key];
    }
  }
  return out;
}

describe("chaos: MCP dispatch", () => {
  test("a tool retries a transient 503 and returns the recovered payload", async () => {
    const server = startMock((_request, index) =>
      index === 0 ? textResponse("unavailable", 503) : jsonResponse({ functions: [{ name: "fn" }] })
    );
    try {
      const client = new AppSyncClient({ baseUrl: server.origin, maxRetries: 1 });
      const res = await callTool("ListFunctions", { apiId: "a1" }, client);

      expect(res).toEqual({ functions: [{ name: "fn" }] });
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("a tool surfaces a 429 after exhausting retries", async () => {
    const server = startMock(() =>
      jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" })
    );
    try {
      const client = new AppSyncClient({ baseUrl: server.origin, maxRetries: 1 });
      await expect(callTool("ListApiKeys", { apiId: "a1" }, client)).rejects.toThrow(/HTTP 429/);
    } finally {
      server.stop();
    }
  });

  test("a tool rejects malformed input before any request is sent", async () => {
    const server = startMock(() => jsonResponse({}));
    try {
      const client = new AppSyncClient({ baseUrl: server.origin });
      await expect(callTool("GetGraphqlApi", { apiId: "" }, client)).rejects.toThrow();
      await expect(
        callTool("UntagResource", { resourceArn: "arn", tagKeys: [] }, client)
      ).rejects.toThrow();
      expect(server.requests).toHaveLength(0);
    } finally {
      server.stop();
    }
  });

  test("a tool handles an empty 204 body", async () => {
    const server = startMock(() => new Response(null, { status: 204 }));
    try {
      const client = new AppSyncClient({ baseUrl: server.origin });
      expect(await callTool("DeleteGraphqlApi", { apiId: "a1" }, client)).toBeUndefined();
    } finally {
      server.stop();
    }
  });

  test("every tool handler is invocable against a mock server", async () => {
    const server = startMock(() => jsonResponse({ ok: true }));
    try {
      const client = new AppSyncClient({ baseUrl: server.origin, maxRetries: 0 });
      const failures: string[] = [];
      let dispatched = 0;
      for (const tool of MCP_TOOLS) {
        const sample = sampleInput(tool.name, tool.inputSchema);
        const parsed = tool.inputSchema.safeParse(sample);
        if (!parsed.success) {
          failures.push(`${tool.name}: sample input rejected ${JSON.stringify(sample)}`);
          continue;
        }
        try {
          const res: unknown = await tool.handler(parsed.data, client);
          if (JSON.stringify(res) !== JSON.stringify({ ok: true })) {
            failures.push(`${tool.name}: unexpected result ${JSON.stringify(res)}`);
          }
          dispatched += 1;
        } catch (error) {
          failures.push(`${tool.name}: ${error instanceof Error ? error.message : "threw"}`);
        }
      }
      expect(failures).toEqual([]);
      expect(dispatched).toBe(MCP_TOOLS.length);
      expect(server.requests).toHaveLength(dispatched);
    } finally {
      server.stop();
    }
  });

  test("findTool returns the schema and handler for a known tool", () => {
    const tool = findTool("UpdateApiCache");
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/v1/apis/{apiId}/ApiCaches/update");
    expect(typeof tool?.handler).toBe("function");
    expect(
      tool?.inputSchema.safeParse({
        apiId: "a1",
        ttl: 60,
        apiCachingBehavior: "FULL_REQUEST_CACHING",
        type: "T2",
      }).success
    ).toBe(true);
    expect(tool?.inputSchema.safeParse({ apiId: "a1" }).success).toBe(false);
  });
});
