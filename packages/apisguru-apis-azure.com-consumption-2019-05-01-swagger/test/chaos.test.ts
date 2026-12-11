import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  withAbort,
  type ClientOptions,
  type ListResult,
  type Operation,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

type Mode = "ok" | "hang" | "malformed" | "empty" | "error-text";

interface MockState {
  mode: Mode;
  retryAfter: string | null;
  statuses: number[];
  hits: number;
  authHeaders: (string | null)[];
  query: URLSearchParams;
}

const state: MockState = {
  mode: "ok",
  retryAfter: null,
  statuses: [],
  hits: 0,
  authHeaders: [],
  query: new URLSearchParams(),
};

const OPERATIONS_OK: ListResult<Operation> = {
  value: [
    {
      name: "Microsoft.Consumption/operations/read",
      display: { provider: "Microsoft.Consumption", resource: "operations", operation: "read" },
    },
  ],
};

const EMPTY_LIST: ListResult<Operation> = { value: [] };

let server: ReturnType<typeof Bun.serve>;

function reset(): void {
  state.mode = "ok";
  state.retryAfter = null;
  state.statuses = [];
  state.hits = 0;
  state.authHeaders = [];
  state.query = new URLSearchParams();
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function queuedResponse(): Response | null {
  if (state.statuses.length === 0) {
    return null;
  }
  const status = state.statuses.shift() ?? 500;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (state.retryAfter !== null) {
    headers["Retry-After"] = state.retryAfter;
  }
  const code = String(status);
  return jsonResponse({ error: { code, message: `chaos status ${code}` } }, status, headers);
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      state.hits += 1;
      state.query = url.searchParams;
      state.authHeaders.push(request.headers.get("authorization"));
      const queued = queuedResponse();
      if (queued !== null) {
        return queued;
      }
      switch (state.mode) {
        case "hang":
          return new Promise<Response>((resolve) => {
            setTimeout(() => {
              resolve(jsonResponse(EMPTY_LIST));
            }, 400);
          });
        case "malformed":
          return new Response('{ "value": [', {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        case "empty":
          return new Response(null, { status: 204 });
        case "error-text":
          return new Response("upstream failure", { status: 500 });
        default:
          return jsonResponse(OPERATIONS_OK);
      }
    },
  });
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  reset();
});

function makeClient(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: `http://127.0.0.1:${server.port}`,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 1000,
    ...overrides,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the promise to reject");
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    state.statuses = [429];
    state.retryAfter = "1";
    const client = makeClient({ maxRetries: 1 });
    const started = Date.now();
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_OK);
    expect(state.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to the base backoff", async () => {
    state.statuses = [429];
    const client = makeClient({ maxRetries: 1, baseDelayMs: 5 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_OK);
    expect(state.hits).toBe(2);
  });

  test("two consecutive 429 responses still recover", async () => {
    state.statuses = [429, 429];
    state.retryAfter = "0";
    const client = makeClient({ maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_OK);
    expect(state.hits).toBe(3);
  });

  test("429 exhausted retries surfaces ApiError with status 429", async () => {
    state.statuses = [429, 429];
    state.retryAfter = "0";
    const client = makeClient({ maxRetries: 1 });
    const error = await captureError(client.operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "429", message: "chaos status 429" } });
    }
    expect(state.hits).toBe(2);
  });

  test("502 is retried and then succeeds", async () => {
    state.statuses = [502];
    const client = makeClient({ maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_OK);
    expect(state.hits).toBe(2);
  });

  test("503 followed by 504 then success keeps retrying", async () => {
    state.statuses = [503, 504];
    const client = makeClient({ maxRetries: 3 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_OK);
    expect(state.hits).toBe(3);
  });

  test("504 exhausted retries surfaces ApiError with status 504", async () => {
    state.statuses = [504, 504];
    const client = makeClient({ maxRetries: 1 });
    const error = await captureError(client.operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(state.hits).toBe(2);
  });

  test("500 is not retried and keeps the raw body", async () => {
    state.mode = "error-text";
    const client = makeClient({ maxRetries: 3 });
    const error = await captureError(client.operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream failure");
    }
    expect(state.hits).toBe(1);
  });

  test("401 is not retried and keeps the parsed error envelope", async () => {
    state.statuses = [401];
    const client = makeClient({ maxRetries: 3 });
    const error = await captureError(
      client.budgetsGet({ scope: "subscriptions/sub", budgetName: "b" })
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ error: { code: "401", message: "chaos status 401" } });
    }
    expect(state.hits).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging upstream is aborted by the per-attempt timeout", async () => {
    state.mode = "hang";
    const client = makeClient({ timeoutMs: 30, maxRetries: 0 });
    const error = await captureError(client.operationsList());
    expect(error instanceof Error).toBe(true);
    expect(state.hits).toBe(1);
  });

  test("a hanging upstream that answers within the timeout succeeds", async () => {
    state.mode = "hang";
    const client = makeClient({ timeoutMs: 2000, maxRetries: 0 });
    const started = Date.now();
    await expect(client.operationsList()).resolves.toEqual(EMPTY_LIST);
    expect(Date.now() - started).toBeGreaterThanOrEqual(350);
  });

  test("a timed-out attempt is retried when retries remain", async () => {
    state.mode = "hang";
    const client = makeClient({ timeoutMs: 30, maxRetries: 1, baseDelayMs: 1 });
    const error = await captureError(client.operationsList());
    expect(error instanceof Error).toBe(true);
    expect(state.hits).toBe(2);
  });

  test("aborting mid-flight cancels the hanging request", async () => {
    state.mode = "hang";
    const controller = new AbortController();
    const client = makeClient({ timeoutMs: 5000, maxRetries: 0 });
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await captureError(pending);
    expect(error instanceof Error).toBe(true);
  });

  test("withAbort rejects with AbortError once the signal fires", async () => {
    const controller = new AbortController();
    const pending = withAbort(sleep(50).then(() => "done"), controller.signal);
    controller.abort();
    const error = await captureError(pending);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("withAbort rejects an already aborted signal before dispatching", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await captureError(withAbort(Promise.resolve("value"), controller.signal));
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("withAbort resolves the underlying value without a signal", async () => {
    await expect(withAbort(Promise.resolve(7))).resolves.toBe(7);
  });
});

describe("chaos: payload edge cases", () => {
  test("malformed JSON on a 200 response is reported as ApiError", async () => {
    state.mode = "malformed";
    const client = makeClient();
    const error = await captureError(client.operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    state.mode = "empty";
    const client = makeClient();
    const result = await client.budgetsDelete({ scope: "subscriptions/sub", budgetName: "b" });
    expect(result).toBeUndefined();
    expect(state.hits).toBe(1);
  });

  test("a 204 response through the MCP server serializes as null text", async () => {
    state.mode = "empty";
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("budgets_delete", {
      scope: "subscriptions/sub",
      budgetName: "b",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("query parameters are encoded and empty values dropped", async () => {
    const client = createClient({ baseUrl: `http://127.0.0.1:${server.port}`, maxRetries: 0 });
    await client.usageDetailsList({
      scope: "subscriptions/sub",
      filter: "properties/usageDate ge '2017-10-01' and (a eq b)",
      top: 7,
      metric: "usage",
      skiptoken: undefined,
      expand: "",
    });
    expect(state.query.get("$filter")).toBe("properties/usageDate ge '2017-10-01' and (a eq b)");
    expect(state.query.get("$top")).toBe("7");
    expect(state.query.get("metric")).toBe("usage");
    expect(state.query.has("$skiptoken")).toBe(false);
    expect(state.query.has("$expand")).toBe(false);
    expect(state.query.get("api-version")).toBe("2019-05-01");
  });

  test("the bearer token is forwarded on every retried attempt", async () => {
    state.statuses = [503];
    const client = makeClient({ accessToken: "token-value", maxRetries: 1 });
    await client.operationsList();
    expect(state.authHeaders).toEqual(["Bearer token-value", "Bearer token-value"]);
  });
});
