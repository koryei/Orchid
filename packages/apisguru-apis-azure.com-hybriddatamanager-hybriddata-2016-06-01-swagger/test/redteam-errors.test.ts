import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { DATA_MANAGER, MANAGER, RESOURCE_GROUP, SUB_ID } from "./fixtures";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const MANAGER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };

const emptyFetch: FetchLike = async () => json(DATA_MANAGER);

describe("redteam depth: If-Match and error propagation", () => {
  test("an If-Match etag carrying CRLF is refused before fetch", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json(DATA_MANAGER);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID }));
    const result = await server.callTool("data_managers_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      parameters: { tags: { a: "b" } },
      ifMatch: "etag\r\nX-Evil: 1",
    });
    expect(result.isError).toBe(true);
    expect(calls).toBe(0);
  });

  test("an If-Match etag without CRLF is forwarded as a header", async () => {
    const seen: { value: string | null } = { value: null };
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.value = new Headers(init?.headers).get("If-Match");
      return json(DATA_MANAGER);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID }));
    const result = await server.callTool("data_managers_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      parameters: { tags: { a: "b" } },
      ifMatch: 'W/"etag-1"',
    });
    expect(result.isError).toBeUndefined();
    expect(seen.value).toBe('W/"etag-1"');
  });

  test("403 and 409 responses surface a status-prefixed error without the token", async () => {
    const secret = "another-secret-token";
    for (const status of [403, 409]) {
      const server = createMcpServer(
        new OrchidClient({
          fetch: async () => json({ error: { code: String(status) } }, status),
          subscriptionId: SUB_ID,
          accessToken: secret,
          maxRetries: 0,
        })
      );
      const result = await server.callTool("data_managers_get", MANAGER_PARAMS);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith(`${status}:`)).toBe(true);
      expect(result.content[0]?.text).not.toContain(secret);
    }
  });

  test("an unknown tool name is reported without echoing the caller input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: emptyFetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("__proto__", { secret: "value" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool");
  });
});
