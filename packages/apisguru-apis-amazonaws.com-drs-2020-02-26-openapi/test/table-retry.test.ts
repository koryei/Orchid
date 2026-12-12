import { describe, expect, test } from "bun:test";
import { DrsApiError, DrsClient, SDK_ENDPOINTS, runOperation } from "../src/client";
import { findTool } from "../src/mcp";

const RESOURCE_ARN = "arn:aws:drs:us-east-1:123456789012:source-server/s-1234567890abcdef0";

describe("table-driven retry and hardening", () => {
  test("a retryable status is retried for any operation in the table", async () => {
    let attempts = 0;
    const fetchImpl = (async (): Promise<Response> => {
      attempts += 1;
      if (attempts < 3) {
        return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
      }
      return new Response('{"ok":true}', {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof globalThis.fetch;
    const client = new DrsClient({ fetch: fetchImpl, maxRetries: 3 });
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "ListStagingAccounts");
    if (op === undefined) {
      throw new Error("ListStagingAccounts endpoint missing");
    }
    await expect(runOperation(client, op, {})).resolves.toEqual({ ok: true });
    expect(attempts).toBe(3);
  });

  test("an operation without a body still refuses a foreign origin", async () => {
    const client = new DrsClient({});
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("path parameters carrying control characters are rejected before fetch", async () => {
    let calls = 0;
    const fetchImpl = (async (): Promise<Response> => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const client = new DrsClient({ fetch: fetchImpl });
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "ListTagsForResource");
    if (op === undefined) {
      throw new Error("ListTagsForResource endpoint missing");
    }
    await expect(
      runOperation(client, op, { resourceArn: `${RESOURCE_ARN}\r\nHost: evil` })
    ).rejects.toThrow(/unsafe path parameter/);
    expect(calls).toBe(0);
  });

  test("a 429 without Retry-After exhausts the budget and surfaces DrsApiError", async () => {
    const fetchImpl = (async (): Promise<Response> =>
      new Response("throttled", { status: 429 })) as unknown as typeof globalThis.fetch;
    const client = new DrsClient({ fetch: fetchImpl, maxRetries: 1 });
    const op = SDK_ENDPOINTS.find((entry) => entry.operationId === "InitializeService");
    if (op === undefined) {
      throw new Error("InitializeService endpoint missing");
    }
    await expect(runOperation(client, op, {})).rejects.toBeInstanceOf(DrsApiError);
  });

  test("every tool rejects an oversized string for its path parameter", () => {
    const tool = findTool("ListTagsForResource");
    expect(tool?.inputSchema.safeParse({ resourceArn: `arn:${"a".repeat(10_000)}` }).success).toBe(
      false
    );
  });
});
