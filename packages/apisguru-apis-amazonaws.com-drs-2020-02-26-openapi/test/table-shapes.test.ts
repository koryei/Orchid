import { describe, expect, test } from "bun:test";
import { DrsApiError, DrsClient, SDK_ENDPOINTS, runOperation } from "../src/client";
import { findTool } from "../src/mcp";
import type { JsonObject } from "../src/client";

const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const RESOURCE_ARN = "arn:aws:drs:us-east-1:123456789012:source-server/s-1234567890abcdef0";

function respondWith(status: number, body: string): typeof globalThis.fetch {
  return (async (): Promise<Response> =>
    new Response(body, { status })) as unknown as typeof globalThis.fetch;
}

describe("table-driven schemas", () => {
  test("structured operations reject unknown fields", () => {
    const tool = findTool("DeleteJob");
    expect(tool?.inputSchema.safeParse({ jobID: "drsjob-1234567890abcdef0" }).success).toBe(true);
    expect(
      tool?.inputSchema.safeParse({ jobID: "drsjob-1234567890abcdef0", extra: 1 }).success
    ).toBe(false);
  });

  test("operations without a body accept only bounded free-form fields", async () => {
    const tool = findTool("InitializeService");
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ maxResults: 1 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ constructor: "x" }).success).toBe(false);
    const hostile = JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, unknown>;
    await expect(tool?.handler(hostile)).rejects.toThrow(/unsafe object key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("optional parameters are accepted and required ones enforced", () => {
    const tool = findTool("DescribeJobs");
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ maxResults: 5, nextToken: "t" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    const snapshots = findTool("DescribeRecoverySnapshots");
    expect(snapshots?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      snapshots?.inputSchema.safeParse({ sourceServerID: SOURCE_SERVER_ID, order: "DESC" }).success
    ).toBe(true);
    expect(
      snapshots?.inputSchema.safeParse({ sourceServerID: SOURCE_SERVER_ID, order: "SIDEWAYS" })
        .success
    ).toBe(false);
  });

  test("path parameters use their dedicated schema", () => {
    const tool = findTool("ListTagsForResource");
    expect(tool?.inputSchema.safeParse({ resourceArn: RESOURCE_ARN }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ resourceArn: "arn:" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });
});

describe("table-driven transport errors", () => {
  test("a non-retryable error surfaces as DrsApiError carrying the operation id", async () => {
    const client = new DrsClient({ fetch: respondWith(403, '{"message":"denied"}'), maxRetries: 0 });
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "GetLaunchConfiguration");
    if (op === undefined) {
      throw new Error("GetLaunchConfiguration endpoint missing");
    }
    let caught: unknown;
    try {
      await runOperation(client, op, { sourceServerID: SOURCE_SERVER_ID } as JsonObject);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DrsApiError);
    expect((caught as DrsApiError).status).toBe(403);
    expect((caught as DrsApiError).message).toBe("HTTP 403 for GetLaunchConfiguration");
  });

  test("an empty success body resolves to undefined", async () => {
    const client = new DrsClient({ fetch: respondWith(204, "") });
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "StopFailback");
    if (op === undefined) {
      throw new Error("StopFailback endpoint missing");
    }
    await expect(runOperation(client, op, { recoveryInstanceID: "i-0123456789abcdef0" })).resolves.toBeUndefined();
  });

  test("oversized body values are rejected before any request is sent", async () => {
    let calls = 0;
    const fetchImpl = (async (): Promise<Response> => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const client = new DrsClient({ fetch: fetchImpl });
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "DescribeJobs");
    if (op === undefined) {
      throw new Error("DescribeJobs endpoint missing");
    }
    await expect(
      runOperation(client, op, { filters: { jobIDs: ["x".repeat(9_000)] } })
    ).rejects.toThrow(/string too long/);
    expect(calls).toBe(0);
  });
});
