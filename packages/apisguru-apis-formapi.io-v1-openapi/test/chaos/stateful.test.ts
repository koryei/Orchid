import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, DocspringClient } from "../../src/client";
import { createMcpServer } from "../../src/mcp";
import { startChaosServer, type ChaosServer } from "./mock-server";

let active: ChaosServer | null = null;

function serve(script: Parameters<typeof startChaosServer>[0]): ChaosServer {
  active = startChaosServer(script);
  return active;
}

afterEach(() => {
  active?.stop();
  active = null;
});

describe("stateful mock: sequences and drift", () => {
  test("cursor pagination walks two pages and stops at next_cursor null", async () => {
    const server = serve((request) => {
      const cursor = new URL(request.url).searchParams.get("cursor");
      if (cursor === null) {
        return {
          kind: "json",
          status: 200,
          body: {
            submissions: [{ id: "sub_1", state: "processed", expired: false, test: false }],
            limit: 1,
            next_cursor: "c2",
          },
        };
      }
      return {
        kind: "json",
        status: 200,
        body: {
          submissions: [{ id: "sub_2", state: "pending", expired: false, test: false }],
          limit: 1,
          next_cursor: null,
        },
      };
    });
    const client = new DocspringClient({ baseUrl: server.baseUrl });
    const first = await client.listSubmissions({ limit: 1 });
    expect(first.next_cursor).toBe("c2");
    const second = await client.listSubmissions({ limit: 1, cursor: first.next_cursor ?? "" });
    expect(second.submissions[0]?.id).toBe("sub_2");
    expect(second.next_cursor).toBeNull();
    expect(server.requests).toHaveLength(2);
  });

  test("cursor drift: a stale cursor is rejected by the server and surfaced", async () => {
    const server = serve((request) => {
      const cursor = new URL(request.url).searchParams.get("cursor");
      return cursor === "stale"
        ? { kind: "json", status: 400, body: { error: "invalid cursor" } }
        : { kind: "json", status: 200, body: { submissions: [], limit: 10, next_cursor: null } };
    });
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 2 });
    const error = await client.listSubmissions({ cursor: "stale" }).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    // 400 is not retryable: exactly one attempt.
    expect(server.requests).toHaveLength(1);
  });

  test("Retry-After jitter across three 429s is clamped and eventually succeeds", async () => {
    const server = serve((_request, call) => {
      if (call > 3) {
        return { kind: "json", status: 200, body: { status: "success" } };
      }
      // Huge Retry-After must be clamped so the test stays fast.
      return {
        kind: "json",
        status: 429,
        body: { message: "slow down" },
        headers: { "Retry-After": String(call * 3600) },
      };
    });
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 3,
      timeoutMs: 10_000,
    });
    const started = Date.now();
    expect(await client.testAuthentication()).toEqual({ status: "success" });
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(server.requests).toHaveLength(4);
  });

  test("a truncated stream body fails cleanly instead of hanging", async () => {
    const server = serve(() => ({
      kind: "raw",
      status: 200,
      body: '{"submissions":[{"id":"sub_1"',
      headers: { "Content-Type": "application/json" },
    }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.listSubmissions()).rejects.toThrow("Malformed JSON response");
  });

  test("a 502 followed by a 429 then success needs three attempts", async () => {
    const server = serve((_request, call) => {
      if (call === 1) return { kind: "json", status: 502, body: { error: "bad gateway" } };
      if (call === 2) return { kind: "json", status: 429, body: { error: "slow" } };
      return { kind: "json", status: 201, body: { id: "tpl_1", name: "T" } };
    });
    const client = new DocspringClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 3,
    });
    const template = await client.createHTMLTemplate({ template: { name: "T" } });
    expect(template.id).toBe("tpl_1");
    expect(server.requests).toHaveLength(3);
  });

  test("stateful mock records the exact method, path and body per attempt", async () => {
    const server = serve(() => ({ kind: "json", status: 200, body: { status: "success" } }));
    const client = new DocspringClient({ baseUrl: server.baseUrl });
    await client.renameFolder("fld_1", { name: "Renamed" });
    const request = server.requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.pathname).toBe("/api/v1/folders/fld_1/rename");
    expect(request?.body).toBe(JSON.stringify({ name: "Renamed" }));
    expect(request?.headers.get("Content-Type")).toBe("application/json");
  });

  test("MCP tool errors keep the HTTP status prefix under chaos", async () => {
    const server = serve(() => ({ kind: "json", status: 503, body: { error: "down" } }));
    const mcp = createMcpServer(
      new DocspringClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await mcp.callTool("get_template", { template_id: "tpl_1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("MCP tool succeeds after a transient outage", async () => {
    const server = serve((_request, call) =>
      call === 1
        ? { kind: "json", status: 503, body: { error: "down" } }
        : { kind: "json", status: 200, body: [{ id: "tpl_1", name: "T" }] }
    );
    const mcp = createMcpServer(
      new DocspringClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await mcp.callTool("list_templates", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([{ id: "tpl_1", name: "T" }]);
  });

  test("empty 204 on a combined submission delete resolves without parsing", async () => {
    const server = serve(() => ({ kind: "empty", status: 204 }));
    const client = new DocspringClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const result = await client.expireCombinedSubmission("com_1");
    expect(result as unknown).toBeUndefined();
    expect(server.requests[0]?.pathname).toBe("/api/v1/combined_submissions/com_1");
  });
});
