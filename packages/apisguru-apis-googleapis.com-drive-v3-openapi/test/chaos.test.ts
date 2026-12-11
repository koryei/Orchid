import { describe, expect, test } from "bun:test";
import { ApiError, DriveClient, createClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { createChaosMock, replies, type MockReply } from "./chaos-mock";

const ABOUT = "/drive/v3/about";

function clientWith(mock: ReturnType<typeof createChaosMock>, overrides: Record<string, unknown> = {}): DriveClient {
  return new DriveClient({
    fetch: mock.fetch,
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

describe("chaos: rate limiting", () => {
  test("retries 429 and honours Retry-After before succeeding", async () => {
    const mock = createChaosMock();
    mock.script([replies.json({ error: "slow down" }, 429, { "Retry-After": "1" }), replies.json({ kind: "drive#about" })]);
    const client = clientWith(mock);
    const started = Date.now();
    const result = await client.aboutGet();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ kind: "drive#about" });
    expect(mock.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("exhausts retries on persistent 429 and reports the status", async () => {
    const mock = createChaosMock(replies.json({ error: "quota" }, 429, { "Retry-After": "0" }));
    const error = await clientWith(mock).aboutGet().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: "quota" });
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("caps Retry-After at two seconds and falls back to linear backoff", async () => {
    const mock = createChaosMock();
    mock.script([
      replies.json({ error: "slow" }, 429, { "Retry-After": "3600" }),
      replies.json({ error: "slow" }, 429),
      replies.json({ ok: true }),
    ]);
    const started = Date.now();
    const result = await clientWith(mock, { maxRetries: 2 }).aboutGet();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ ok: true });
    expect(elapsed).toBeLessThan(4_000);
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const mock = createChaosMock();
      mock.script([replies.json({ error: `upstream ${status}` }, status), replies.json({ recovered: true })]);
      const result = await clientWith(mock).aboutGet();
      expect(result).toEqual({ recovered: true });
      expect(mock.calls).toHaveLength(2);
    });
  }

  test("gives up after the retry budget on a lasting 503", async () => {
    const mock = createChaosMock(replies.json({ error: "maintenance" }, 503));
    const error = await clientWith(mock, { maxRetries: 1 }).aboutGet().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("does not retry a deterministic 400", async () => {
    const mock = createChaosMock(replies.json({ error: "bad request" }, 400));
    await expect(clientWith(mock, { maxRetries: 5 }).aboutGet()).rejects.toThrow("HTTP 400");
    expect(mock.calls).toHaveLength(1);
  });

  test("retries network failures and surfaces the last error", async () => {
    const mock = createChaosMock(replies.network("socket hang up"));
    const error = await clientWith(mock, { maxRetries: 1 }).aboutGet().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("socket hang up");
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("recovers when a network failure is followed by a success", async () => {
    const mock = createChaosMock();
    mock.script([replies.network("ECONNRESET"), replies.json({ healed: true })]);
    await expect(clientWith(mock).aboutGet()).resolves.toEqual({ healed: true });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after the per-attempt timeout", async () => {
    const mock = createChaosMock(replies.hang(500));
    const error = await clientWith(mock, { timeoutMs: 20, maxRetries: 0 })
      .aboutGet()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("a caller abort stops retries immediately", async () => {
    const mock = createChaosMock(replies.hang(200));
    const controller = new AbortController();
    const pending = clientWith(mock, { maxRetries: 4 }).aboutGet({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const mock = createChaosMock();
    const controller = new AbortController();
    controller.abort();
    await expect(clientWith(mock).aboutGet({}, { signal: controller.signal })).rejects.toThrow(
      "Request aborted"
    );
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const mock = createChaosMock(replies.raw('{"kind": "drive#ab', 200, { "Content-Type": "application/json" }));
    const error = await clientWith(mock, { maxRetries: 0 })
      .aboutGet()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"kind": "drive#ab');
    }
  });

  test("keeps raw text bodies for non-2xx malformed responses", async () => {
    const mock = createChaosMock(replies.raw("<html>bad gateway</html>", 500));
    const error = await clientWith(mock, { maxRetries: 0 })
      .aboutGet()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const mock = createChaosMock(replies.empty(204));
    const result = await clientWith(mock).filesDelete({ fileId: "f1" });
    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("an empty body on a 200 response is treated as no content", async () => {
    const mock = createChaosMock(replies.raw("", 200));
    await expect(clientWith(mock).aboutGet()).resolves.toBeUndefined();
  });
});

describe("chaos: MCP edge cases", () => {
  test("a 204 delete renders an empty text block instead of crashing", async () => {
    const mock = createChaosMock(replies.empty(204));
    const server = createMcpServer(clientWith(mock));
    const result = await server.callTool("drive_files_delete", { fileId: "f1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
  });

  test("MCP surfaces a retried 503 as an error result with the status prefix", async () => {
    const mock = createChaosMock(replies.json({ error: "down" }, 503));
    const server = createMcpServer(clientWith(mock, { maxRetries: 1 }));
    const result = await server.callTool("drive_about_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(mock.calls).toHaveLength(2);
  });

  test("MCP rejects a malformed JSON body from a healthy endpoint", async () => {
    const mock = createChaosMock(replies.raw("{oops", 200));
    const tools = createMcpTools(clientWith(mock, { maxRetries: 0 }));
    const tool = tools.find((entry) => entry.operationId === "drive.files.list");
    if (!tool) {
      throw new Error("drive.files.list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
  });
});

describe("chaos: statefulness", () => {
  test("per-path scripts advance independently", async () => {
    const mock = createChaosMock();
    const script: MockReply[] = [replies.json({ error: "busy" }, 503), replies.json({ done: true })];
    mock.script(script, ABOUT);
    mock.script([replies.json({ files: [] })], "/drive/v3/files");
    const client = clientWith(mock);
    const about = await client.aboutGet();
    const files = await client.filesList();
    expect(about).toEqual({ done: true });
    expect(files).toEqual({ files: [] });
    expect(mock.countFor(ABOUT)).toBe(2);
    expect(mock.countFor("/drive/v3/files")).toBe(1);
  });

  test("the mock records method, body and headers for every call", async () => {
    const mock = createChaosMock();
    const client = createClient({ fetch: mock.fetch, accessToken: "tok", apiKey: "k1" });
    await client.filesUpdate({ fileId: "f9", body: { name: "n" } });
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ name: "n" }));
    expect(call?.headers.get("Authorization")).toBe("Bearer tok");
    expect(call?.url.searchParams.get("key")).toBe("k1");
  });
});
