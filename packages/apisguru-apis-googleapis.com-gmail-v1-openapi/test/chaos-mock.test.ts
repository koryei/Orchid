import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { ApiError, OrchidClient, createMcpServer } from "../src/index";

/**
 * Stateful chaos mock HTTP server: one real Bun.serve instance whose behaviour
 * changes per request (429 with Retry-After, 502/503/504, a hang, malformed
 * JSON, an empty 204 and a non-JSON error body).
 */

const counters = new Map<string, number>();

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

const server = Bun.serve({
  port: 0,
  fetch(request: Request): Response | Promise<Response> {
    const path = new URL(request.url).pathname;
    const n = bump(path);
    if (path.endsWith("/profile")) {
      if (n <= 2) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0.01" } });
      }
      return json({ emailAddress: "chaos@example.com", messagesTotal: n });
    }
    if (path.endsWith("/labels")) {
      if (n === 1) return new Response("upstream unavailable", { status: 503 });
      if (n === 2) return new Response("bad gateway", { status: 502 });
      return json({ labels: [{ id: "INBOX" }] });
    }
    if (path.endsWith("/threads")) {
      return new Response('{"threads":', { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (path.endsWith("/history")) {
      return new Response(null, { status: 204 });
    }
    if (path.endsWith("/messages")) {
      if (n <= 3) return new Response("gateway timeout", { status: 504 });
      return json({ messages: [] });
    }
    if (path.endsWith("/stop")) {
      return new Promise<Response>(() => {
        // Never settles: only the client-side AbortController can end this.
      });
    }
    if (path.endsWith("/watch")) {
      return new Response("plain text failure", { status: 500 });
    }
    if (path.endsWith("/drafts")) {
      return new Response("", { status: 200 });
    }
    return new Response("missing", { status: 404 });
  },
});

const baseUrl = server.url.origin;

function client(options: { timeoutMs?: number; maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    accessToken: "chaos-token",
    baseDelayMs: 5,
    timeoutMs: options.timeoutMs ?? 2_000,
    maxRetries: options.maxRetries ?? 2,
  });
}

beforeEach(() => {
  counters.clear();
});

afterAll(async () => {
  await server.stop(true);
});

describe("chaos mock: rate limits and transient outages", () => {
  it("retries 429 responses with Retry-After and then succeeds", async () => {
    const profile = await client().usersGetProfile("me");
    expect(profile.emailAddress).toBe("chaos@example.com");
    expect(profile.messagesTotal).toBe(3);
    expect(counters.get("/gmail/v1/users/me/profile")).toBe(3);
  });

  it("recovers from a 503 followed by a 502", async () => {
    const labels = await client().labelsList("me");
    expect(labels.labels?.[0]?.id).toBe("INBOX");
    expect(counters.get("/gmail/v1/users/me/labels")).toBe(3);
  });

  it("throws ApiError carrying the last 504 status once retries are exhausted", async () => {
    const failing = client({ maxRetries: 1 });
    await expect(failing.messagesList("me")).rejects.toBeInstanceOf(ApiError);
    try {
      await failing.messagesList("me");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(504);
    }
    expect(counters.get("/gmail/v1/users/me/messages")).toBe(4);
  });

  it("aborts a hanging response via the per-attempt timeout", async () => {
    const hanging = client({ timeoutMs: 30, maxRetries: 0 });
    await expect(hanging.usersStop("me")).rejects.toBeDefined();
  });

  it("surfaces malformed JSON on a 2xx response as ApiError", async () => {
    try {
      await client().threadsList("me");
      throw new Error("expected a malformed JSON failure");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(200);
      expect((error as ApiError).message).toMatch(/Malformed JSON/);
    }
  });

  it("returns undefined for an empty 204 response", async () => {
    const history = await client().historyList("me");
    expect(history).toBeUndefined();
  });

  it("returns undefined for an empty 200 body", async () => {
    const drafts = await client().draftsList("me");
    expect(drafts).toBeUndefined();
  });

  it("keeps the raw text body for a non-JSON error response", async () => {
    try {
      await client({ maxRetries: 0 }).usersWatch("me", { topicName: "projects/p/topics/t" });
      throw new Error("expected a 500 failure");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(500);
      expect((error as ApiError).body).toBe("plain text failure");
    }
  });
});

describe("chaos mock: MCP tools over the stateful server", () => {
  it("dispatches a tool handler through the retrying SDK transport", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("gmail_users_getProfile", { userId: "me" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text.includes("chaos@example.com")).toBe(true);
  });

  it("reports malformed JSON as a tool error carrying the status", async () => {
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("gmail_users_threads_list", { userId: "me" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("200:")).toBe(true);
  });

  it("reports a timeout as a tool error instead of hanging", async () => {
    const mcp = createMcpServer(client({ timeoutMs: 30, maxRetries: 0 }));
    const result = await mcp.callTool("gmail_users_stop", { userId: "me" });
    expect(result.isError).toBe(true);
  });

  it("returns OK for an empty 204 payload", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("gmail_users_history_list", { userId: "me" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });
});
