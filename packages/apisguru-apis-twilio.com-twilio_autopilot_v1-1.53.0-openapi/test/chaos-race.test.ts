import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, AutopilotClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { OAuthError, OAuthTokenProvider, type FetchLike } from "../src/oauth";

type Handle = (request: Request, hit: number) => Response | Promise<Response>;

interface MockServer {
  readonly url: string;
  readonly hits: number;
  readonly requests: Request[];
  stop(): void;
}

const running: MockServer[] = [];

/** Stateful mock HTTP server: the reply is a function of the hit count. */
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

const ASSISTANT_SID = "UA11111111111111111111111111111111";
const TASK_SID = "UD22222222222222222222222222222222";

function client(mock: MockServer, overrides: Record<string, unknown> = {}): AutopilotClient {
  return new AutopilotClient({ baseUrl: mock.url, baseDelayMs: 1, maxRetries: 2, ...overrides });
}

describe("chaos: retry budget and backoff", () => {
  test("a persistent 504 exhausts maxRetries then throws ApiError", async () => {
    const mock = startMock(() => json({ message: "timeout upstream" }, 504));
    const error = await client(mock, { maxRetries: 2 }).fetchAssistant(ASSISTANT_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(mock.hits).toBe(3);
  });

  test("Retry-After is clamped so a huge value cannot stall the client", async () => {
    const mock = startMock((_req, hit) =>
      hit === 1 ? json({}, 429, { "Retry-After": "3600" }) : json({ assistant_sid: "UA1" })
    );
    const started = performance.now();
    await client(mock, { baseDelayMs: 0, maxRetries: 1 }).fetchDefaults(ASSISTANT_SID);
    expect(performance.now() - started).toBeLessThan(4_000);
    expect(mock.hits).toBe(2);
  });

  test("maxRetries 0 performs exactly one attempt", async () => {
    const mock = startMock(() => json({}, 503));
    await expect(client(mock, { maxRetries: 0 }).fetchAssistant(ASSISTANT_SID)).rejects.toThrow("HTTP 503");
    expect(mock.hits).toBe(1);
  });

  test("an alternating 502/503 sequence still converges", async () => {
    const mock = startMock((_req, hit) => {
      if (hit === 1) return json({}, 502);
      if (hit === 2) return json({}, 503);
      return json({ sid: TASK_SID });
    });
    await expect(client(mock, { maxRetries: 3 }).fetchTask(ASSISTANT_SID, TASK_SID)).resolves.toEqual({
      sid: TASK_SID,
    });
    expect(mock.hits).toBe(3);
  });

  test("a 429 with a non-numeric Retry-After falls back to base delay", async () => {
    const mock = startMock((_req, hit) => (hit === 1 ? json({}, 429, { "Retry-After": "soon" }) : json({})));
    await client(mock, { baseDelayMs: 5, maxRetries: 1 }).listWebhook(ASSISTANT_SID);
    expect(mock.hits).toBe(2);
  });
});

describe("chaos: body edge cases", () => {
  test("a 200 with JSON null resolves to null", async () => {
    const mock = startMock(() => new Response("null", { status: 200 }));
    await expect(client(mock).fetchAssistant(ASSISTANT_SID)).resolves.toBeNull();
  });

  test("a 204 from a list endpoint resolves to undefined", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    await expect(client(mock).listSample(ASSISTANT_SID, TASK_SID)).resolves.toBeUndefined();
  });

  test("an error body with invalid JSON keeps the raw text", async () => {
    const mock = startMock(() => new Response("{broken", { status: 400 }));
    const error = await client(mock).createSample(ASSISTANT_SID, TASK_SID, { Language: "en-US" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{broken");
    }
  });

  test("a header value with a bare newline is rejected before any request", async () => {
    const mock = startMock(() => json({}));
    await expect(
      client(mock, { headers: { "X-Multi": "a\nb" } }).fetchAssistant(ASSISTANT_SID)
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.hits).toBe(0);
  });
});

describe("chaos: MCP dispatch edge cases", () => {
  test("a 502 survives retries inside the tool handler", async () => {
    const mock = startMock((_req, hit) => (hit === 1 ? json({}, 502) : json({ sid: ASSISTANT_SID })));
    const server = createMcpServer(client(mock));
    const result = await server.callTool("fetch_assistant", { Sid: ASSISTANT_SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ sid: ASSISTANT_SID });
    expect(mock.hits).toBe(2);
  });

  test("a 503 exhaustion is reported as a tool error with its status", async () => {
    const mock = startMock(() => json({ message: "down" }, 503));
    const server = createMcpServer(client(mock, { maxRetries: 1 }));
    const result = await server.callTool("fetch_defaults", { AssistantSid: ASSISTANT_SID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a 204 from an update reports no content", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    const server = createMcpServer(client(mock));
    const result = await server.callTool("update_webhook", { AssistantSid: ASSISTANT_SID, Sid: "UM1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });
});

describe("chaos: OAuth refresh races", () => {
  function provider(fetchImpl: FetchLike, now: () => number = () => 0): OAuthTokenProvider {
    return new OAuthTokenProvider({
      tokenUrl: "https://oauth.test/token",
      clientId: "client-id",
      clientSecret: "client-secret",
      fetch: fetchImpl,
      skewMs: 0,
      now,
    });
  }

  test("concurrent callers after a stale seed share one refresh", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(JSON.stringify({ access_token: `tok-${calls}`, expires_in: 3600 }));
    };
    const tokens = provider(fetchImpl, () => 10_000);
    tokens.setToken({ accessToken: "stale", expiresAt: 1 });
    expect(tokens.isExpired()).toBe(true);
    const results = await Promise.all(Array.from({ length: 10 }, () => tokens.getToken()));
    expect(calls).toBe(1);
    expect(tokens.refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["tok-1"]));
  });

  test("a rejected refresh is cleared so the next caller retries", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("{}", { status: 500 });
      }
      return new Response(JSON.stringify({ access_token: "tok-ok", expires_in: 60 }));
    };
    const tokens = provider(fetchImpl);
    const failed = await tokens.getToken().catch((err: unknown) => err);
    expect(failed instanceof OAuthError).toBe(true);
    await expect(tokens.getToken()).resolves.toBe("tok-ok");
    expect(tokens.refreshes).toBe(2);
  });

  test("a refresh race with an expiring token refreshes exactly once", async () => {
    let clock = 0;
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response(JSON.stringify({ access_token: `tok-${calls}`, expires_in: 10 }));
    };
    const tokens = provider(fetchImpl, () => clock);
    await tokens.getToken();
    clock = 10_000;
    expect(tokens.isExpired()).toBe(true);
    const results = await Promise.all([tokens.getToken(), tokens.getToken(), tokens.getToken()]);
    expect(calls).toBe(2);
    expect(new Set(results)).toEqual(new Set(["tok-2"]));
  });
});
