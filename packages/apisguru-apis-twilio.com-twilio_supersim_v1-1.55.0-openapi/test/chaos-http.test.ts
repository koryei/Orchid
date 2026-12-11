import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, SupersimClient, retryAfterMs, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Hit {
  readonly path: string;
  readonly method: string;
  readonly authorization: string | null;
  readonly body: string;
}

type Reply = (hit: Hit) => Response | Promise<Response>;

interface MockServer {
  readonly port?: number;
  stop(force?: boolean): void;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Stateful mock HTTP server whose reply changes on every request. */
class ChaosMock {
  private server: MockServer | null = null;
  private boundPort = 0;
  readonly hits: Hit[] = [];
  private script: Reply[] = [];
  private fallback: Reply = () => json({ ok: true });

  start(): void {
    if (this.server !== null) {
      return;
    }
    const self = this;
    const server = Bun.serve({
      port: 0,
      fetch: async (request: Request): Promise<Response> => {
        const hit: Hit = {
          path: new URL(request.url).pathname,
          method: request.method,
          authorization: request.headers.get("authorization"),
          body: await request.text(),
        };
        self.hits.push(hit);
        const next = self.script.shift() ?? self.fallback;
        return next(hit);
      },
    });
    this.server = server;
    this.boundPort = server.port ?? 0;
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.boundPort}`;
  }

  get fetch(): FetchLike {
    return (input, init) => fetch(input, init);
  }

  plan(...replies: Reply[]): void {
    this.script = [...replies];
  }

  reset(): void {
    this.hits.length = 0;
    this.script = [];
    this.fallback = () => json({ ok: true });
  }

  stop(): void {
    this.server?.stop(true);
    this.server = null;
  }
}

const mock = new ChaosMock();

function client(options: { maxRetries?: number; baseDelayMs?: number } = {}): SupersimClient {
  return new SupersimClient({
    fetch: mock.fetch,
    baseUrl: mock.baseUrl,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
  });
}

describe("chaos: rate limits and transient outages", () => {
  beforeAll(() => {
    mock.start();
  });
  afterAll(() => {
    mock.stop();
  });
  beforeEach(() => {
    mock.reset();
  });

  test("429 with Retry-After is retried before the successful response", async () => {
    mock.plan(
      () => json({ message: "slow down" }, 429, { "Retry-After": "0.02" }),
      () => json({ sims: [{ sid: "HS1" }] })
    );
    const started = Date.now();
    const page = await client().listSim();
    expect(page.sims?.[0]?.sid).toBe("HS1");
    expect(mock.hits).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(10);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    mock.plan(
      () => json({ message: "slow down" }, 429),
      () => json({ message: "slow down" }, 429),
      () => json({ fleets: [] })
    );
    const started = Date.now();
    const page = await client({ maxRetries: 2, baseDelayMs: 5 }).listFleet();
    expect(page).toEqual({ fleets: [] });
    expect(mock.hits).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(10);
  });

  test("retries 502, 503 and 504 in order before returning data", async () => {
    mock.plan(
      () => json({ message: "bad gateway" }, 502),
      () => json({ message: "unavailable" }, 503),
      () => json({ message: "gateway timeout" }, 504),
      () => json({ networks: [] })
    );
    await expect(client({ maxRetries: 3 }).listNetwork()).resolves.toEqual({ networks: [] });
    expect(mock.hits).toHaveLength(4);
  });

  test("surfaces the last 503 as ApiError once the retry budget is spent", async () => {
    mock.plan(
      () => json({ message: "down" }, 503),
      () => json({ message: "down" }, 503)
    );
    const error = await client({ maxRetries: 1 })
      .listNetwork()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("does not retry a 400 client error", async () => {
    mock.plan(() => json({ message: "bad request" }, 400));
    await expect(client({ maxRetries: 3 }).listUsageRecord()).rejects.toThrow("HTTP 400");
    expect(mock.hits).toHaveLength(1);
  });

  test("retries a POST with an identical method and form body", async () => {
    mock.plan(
      () => json({ message: "unavailable" }, 503),
      () => json({ sid: "HG1" }, 201)
    );
    const command = await client().createIpCommand({
      Sim: "HS1",
      Payload: "ping",
      DevicePort: 9000,
    });
    expect(command.sid).toBe("HG1");
    expect(mock.hits.map((hit) => hit.method)).toEqual(["POST", "POST"]);
    expect(mock.hits[1]?.body).toBe(mock.hits[0]?.body ?? "");
    expect(mock.hits[1]?.body).toContain("Payload=ping");
  });

  test("parses Retry-After seconds, HTTP dates and caps hostile values", () => {
    const header = (value: string): Response =>
      new Response(null, { status: 429, headers: { "Retry-After": value } });
    expect(retryAfterMs(header("1"))).toBe(1000);
    expect(retryAfterMs(header("9999"))).toBe(2000);
    expect(retryAfterMs(header("soon"))).toBe(0);
    expect(retryAfterMs(new Response(null, { status: 429 }))).toBe(0);
    expect(retryAfterMs(header(new Date(Date.now() + 5000).toUTCString()))).toBe(2000);
  });
});

describe("chaos: malformed and empty payloads", () => {
  beforeAll(() => {
    mock.start();
  });
  afterAll(() => {
    mock.stop();
  });
  beforeEach(() => {
    mock.reset();
  });

  test("malformed JSON on a 200 response rejects without retrying", async () => {
    mock.plan(() => new Response("{not-json", { status: 200 }));
    await expect(client({ maxRetries: 3 }).listSettingsUpdate()).rejects.toThrow(
      "Malformed JSON response"
    );
    expect(mock.hits).toHaveLength(1);
  });

  test("malformed JSON on an error response is kept as the raw body", async () => {
    mock.plan(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const error = await client({ maxRetries: 0 })
      .listUsageRecord()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 No Content resolves to undefined", async () => {
    mock.plan(() => new Response(null, { status: 204 }));
    await expect(client().deleteNetworkAccessProfileNetwork("HA1", "HW1")).resolves.toBeUndefined();
    expect(mock.hits[0]?.method).toBe("DELETE");
    expect(mock.hits[0]?.path).toBe("/v1/NetworkAccessProfiles/HA1/Networks/HW1");
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    mock.plan(() => new Response("", { status: 200 }));
    await expect(client().listSim()).resolves.toBeUndefined();
  });

  test("a truncated stream body is reported as malformed JSON", async () => {
    mock.plan(
      () =>
        new Response('{"sims": [{"sid": "HS1"', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    await expect(client({ maxRetries: 0 }).listSim()).rejects.toThrow("Malformed JSON response");
  });

  test("error bodies redact credentials before escaping", async () => {
    const secret = "super-secret-token";
    mock.plan(() => json({ message: `denied for ${secret}`, token: secret }, 401));
    const authenticated = new SupersimClient({
      fetch: mock.fetch,
      baseUrl: mock.baseUrl,
      accountSid: "AC123",
      authToken: secret,
      maxRetries: 0,
    });
    const error = await authenticated.listSim().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
      expect(JSON.stringify(error.body).includes(secret)).toBe(false);
    }
  });
});

describe("chaos: MCP tools over a failing API", () => {
  beforeAll(() => {
    mock.start();
  });
  afterAll(() => {
    mock.stop();
  });
  beforeEach(() => {
    mock.reset();
  });

  test("delete tool reports success for an empty 204 response", async () => {
    mock.plan(() => new Response(null, { status: 204 }));
    const server = createMcpServer(client());
    const result = await server.callTool("delete_network_access_profile_network", {
      NetworkAccessProfileSid: "HA1",
      Sid: "HW1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("malformed JSON surfaces as an MCP error result", async () => {
    mock.plan(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(client());
    const result = await server.callTool("list_sim", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP tools inherit retry behaviour from the SDK pipeline", async () => {
    mock.plan(
      () => json({ message: "slow" }, 429, { "Retry-After": "0" }),
      () => json({ sims: [] })
    );
    const server = createMcpServer(client());
    const result = await server.callTool("list_sim", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual({ sims: [] });
    expect(mock.hits).toHaveLength(2);
  });

  test("a persistent outage becomes an MCP error carrying the HTTP status", async () => {
    mock.plan(
      () => json({ message: "down" }, 503),
      () => json({ message: "down" }, 503)
    );
    const server = createMcpServer(client({ maxRetries: 1 }));
    const result = await server.callTool("fetch_sim", { Sid: "HS1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});

describe("chaos: timeouts and network failures", () => {
  function hangingFetch(): FetchLike {
    return (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted === true) {
          reject(new Error("aborted"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
  }

  test("a hung request is aborted after timeoutMs and reported as a timeout", async () => {
    const hanging = new SupersimClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    await expect(hanging.listSim()).rejects.toThrow("request timed out after 10ms");
  });

  test("timeouts are retried while retries remain", async () => {
    let calls = 0;
    const flaky: FetchLike = (input, init) => {
      calls += 1;
      return calls === 1 ? hangingFetch()(input, init) : Promise.resolve(json({ sims: [] }));
    };
    const resilient = new SupersimClient({
      fetch: flaky,
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(resilient.listSim()).resolves.toEqual({ sims: [] });
    expect(calls).toBe(2);
  });

  test("network failures are retried and then surfaced", async () => {
    let calls = 0;
    const failing: FetchLike = async () => {
      calls += 1;
      throw new Error("connection reset");
    };
    const clientUnderTest = new SupersimClient({ fetch: failing, maxRetries: 2, baseDelayMs: 1 });
    await expect(clientUnderTest.listSim()).rejects.toThrow("connection reset");
    expect(calls).toBe(3);
  });
});
