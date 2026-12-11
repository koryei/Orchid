import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, AutopilotClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

type Handle = (request: Request, hit: number) => Response | Promise<Response>;

interface MockServer {
  readonly url: string;
  readonly hits: number;
  readonly requests: Request[];
  stop(): void;
}

const running: MockServer[] = [];

/** Start a stateful local HTTP mock whose reply depends on the hit count. */
function startMock(handle: Handle): MockServer {
  const requests: Request[] = [];
  const state = { hits: 0 };
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      state.hits += 1;
      requests.push(request.clone());
      return handle(request, state.hits);
    },
  });
  const mock: MockServer = {
    url: `http://127.0.0.1:${server.port}`,
    get hits() {
      return state.hits;
    },
    requests,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    setTimeout(() => undefined, 0);
  });
}

const ASSISTANT_SID = "UA11111111111111111111111111111111";

function client(mock: MockServer, overrides: Record<string, unknown> = {}): AutopilotClient {
  return new AutopilotClient({ baseUrl: mock.url, baseDelayMs: 1, maxRetries: 2, ...overrides });
}

describe("chaos: 429 rate limiting", () => {
  test("honours a fractional Retry-After before retrying", async () => {
    const mock = startMock((_req, hit) =>
      hit === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0.05" })
        : json({ sid: ASSISTANT_SID })
    );
    const started = performance.now();
    const result = await client(mock, { baseDelayMs: 0 }).fetchAssistant(ASSISTANT_SID);
    const elapsed = performance.now() - started;
    expect(result).toEqual({ sid: ASSISTANT_SID });
    expect(mock.hits).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("surfaces ApiError with status and body once 429 retries are exhausted", async () => {
    const mock = startMock(() => json({ code: 20429, message: "too many" }, 429));
    const error = await client(mock, { maxRetries: 1 }).fetchAssistant(ASSISTANT_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 20429, message: "too many" });
    }
    expect(mock.hits).toBe(2);
  });

  test("falls back to base delay when Retry-After is absent", async () => {
    const mock = startMock((_req, hit) => (hit === 1 ? json({}, 429) : json({ sid: "UA1" })));
    const started = performance.now();
    await client(mock, { baseDelayMs: 20, maxRetries: 1 }).fetchAssistant(ASSISTANT_SID);
    expect(performance.now() - started).toBeGreaterThanOrEqual(15);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const mock = startMock((_req, hit) => (hit === 1 ? json({ message: "outage" }, status) : json({ assistant_sid: "UA1" })));
      const result = await client(mock).fetchDefaults(ASSISTANT_SID);
      expect(result).toEqual({ assistant_sid: "UA1" });
      expect(mock.hits).toBe(2);
    });
  }

  test("does not retry a non-transient 500", async () => {
    const mock = startMock(() => json({ message: "boom" }, 500));
    await expect(client(mock, { maxRetries: 3 }).fetchAssistant(ASSISTANT_SID)).rejects.toThrow("HTTP 500");
    expect(mock.hits).toBe(1);
  });

  test("rides a stateful 503 then 429 then 200 sequence", async () => {
    const mock = startMock((_req, hit) => {
      if (hit === 1) return json({}, 503);
      if (hit === 2) return json({}, 429, { "Retry-After": "0" });
      return json({ assistant_sid: "UA1", samples_count: 1 });
    });
    const result = await client(mock, { maxRetries: 3 }).fetchTaskStatistics(ASSISTANT_SID, "UD1");
    expect(result).toEqual({ assistant_sid: "UA1", samples_count: 1 });
    expect(mock.hits).toBe(3);
  });

  test("keeps concurrent requests retrying independently", async () => {
    const mock = startMock((_req, hit) => (hit <= 2 ? json({}, 503) : json({ sid: "UA1" })));
    const results = await Promise.all([
      client(mock).fetchAssistant(ASSISTANT_SID),
      client(mock).fetchAssistant(ASSISTANT_SID),
      client(mock).fetchAssistant(ASSISTANT_SID),
    ]);
    expect(results).toHaveLength(3);
    expect(mock.hits).toBeGreaterThanOrEqual(3);
  });

  test("replays the identical form body on every retry", async () => {
    const bodies: string[] = [];
    let calls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      calls += 1;
      bodies.push(String(init?.body ?? ""));
      return calls === 1 ? json({}, 503) : json({ sid: "UA1" });
    };
    const sdk = new AutopilotClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await sdk.createAssistant({ FriendlyName: "Bot", LogQueries: true });
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toBe(bodies[1]);
    expect(new URLSearchParams(bodies[0] ?? "").get("FriendlyName")).toBe("Bot");
  });

  test("replays the identical query string on every retry", async () => {
    const mock = startMock((_req, hit) => (hit === 1 ? json({}, 502) : json({ assistants: [] })));
    await client(mock).listAssistant({ PageSize: 5, PageToken: "abc" });
    const urls = mock.requests.map((req) => new URL(req.url).search);
    expect(urls[0]).toBe("?PageSize=5&PageToken=abc");
    expect(urls[1]).toBe(urls[0] as string);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after the per-attempt timeout", async () => {
    const mock = startMock(() => hang());
    await expect(
      client(mock, { timeoutMs: 30, maxRetries: 0 }).fetchAssistant(ASSISTANT_SID)
    ).rejects.toThrow();
    expect(mock.hits).toBe(1);
  });

  test("retries after a timeout and then gives up", async () => {
    const mock = startMock(() => hang());
    await expect(
      client(mock, { timeoutMs: 20, maxRetries: 1 }).fetchStyleSheet(ASSISTANT_SID)
    ).rejects.toThrow();
    expect(mock.hits).toBe(2);
  });

  test("a slow but in-time response still resolves", async () => {
    const mock = startMock(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return json({ sid: "UA1" });
    });
    const result = await client(mock, { timeoutMs: 500 }).fetchAssistant(ASSISTANT_SID);
    expect(result).toEqual({ sid: "UA1" });
  });

  test("a caller abort rejects the pending request", async () => {
    const mock = startMock(() => hang());
    const controller = new AbortController();
    const pending = client(mock, { timeoutMs: 5_000, maxRetries: 0 }).fetchAssistant(ASSISTANT_SID, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 15);
    await expect(pending).rejects.toThrow();
  });
});

describe("chaos: malformed payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const mock = startMock(() => new Response("{oops", { status: 200 }));
    await expect(client(mock, { maxRetries: 0 }).fetchStyleSheet(ASSISTANT_SID)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("keeps the raw text body of a malformed 503 error", async () => {
    const mock = startMock(() => new Response("<html>bad gateway</html>", { status: 503 }));
    const error = await client(mock, { maxRetries: 0 }).fetchAssistant(ASSISTANT_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("resolves undefined for an empty 200 body", async () => {
    const mock = startMock(() => new Response("", { status: 200 }));
    await expect(client(mock).fetchAssistant(ASSISTANT_SID)).resolves.toBeUndefined();
  });

  test("resolves undefined for a 204 delete", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    await expect(client(mock).deleteWebhook(ASSISTANT_SID, "UM1")).resolves.toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
  });

  test("resolves undefined for a 204 create", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    await expect(client(mock).createTask(ASSISTANT_SID, { UniqueName: "greet" })).resolves.toBeUndefined();
  });

  test("surfaces a 404 with the parsed JSON error body", async () => {
    const mock = startMock(() => json({ code: 20404, message: "not found" }, 404));
    const error = await client(mock).fetchTask(ASSISTANT_SID, "UD9").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: 20404, message: "not found" });
    }
  });
});

describe("chaos: MCP tool dispatch under failure", () => {
  test("reports an exhausted 429 as a tool error", async () => {
    const mock = startMock(() => json({ message: "too many" }, 429));
    const server = createMcpServer(client(mock, { maxRetries: 1 }));
    const result = await server.callTool("fetch_assistant", { Sid: ASSISTANT_SID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("reports a 204 delete as no content", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    const server = createMcpServer(client(mock));
    const result = await server.callTool("delete_assistant", { Sid: ASSISTANT_SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("rejects a malformed JSON tool input without touching the network", async () => {
    const mock = startMock(() => json({}));
    const server = createMcpServer(client(mock));
    const result = await server.callTool("fetch_assistant", { Sid: "" });
    expect(result.isError).toBe(true);
    expect(mock.hits).toBe(0);
  });
});
