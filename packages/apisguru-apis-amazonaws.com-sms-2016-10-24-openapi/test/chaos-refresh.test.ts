import { afterEach, describe, expect, test } from "bun:test";
import { SmsApiError, SmsClient, TARGET_PREFIX } from "../src/client";
import { callTool } from "../src/mcp";
import { createSingleFlight } from "../src/security";

interface Hit {
  target: string | null;
  auth: string | null;
}

interface Mock {
  baseUrl: string;
  hits: Hit[];
  stop: () => void;
}

type Step = (hit: Hit, index: number) => Response | Promise<Response>;

const running: Mock[] = [];

function startMock(step: Step): Mock {
  const hits: Hit[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      await request.text();
      const hit: Hit = {
        target: request.headers.get("x-amz-target"),
        auth: request.headers.get("authorization"),
      };
      hits.push(hit);
      return step(hit, hits.length - 1);
    },
  });
  const mock: Mock = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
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

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

interface TokenSource {
  token: () => Promise<string>;
  refreshes: () => number;
}

/** A token source whose refresh is single-flighted, like a real OAuth client. */
function tokenSource(delayMs = 10, failFirst = false): TokenSource {
  let current = "token-0";
  let count = 0;
  const refresh = createSingleFlight(async (): Promise<string> => {
    count += 1;
    const attempt = count;
    await Bun.sleep(delayMs);
    if (failFirst && attempt === 1) {
      throw new Error("refresh failed");
    }
    current = `token-${attempt}`;
    return current;
  });
  return { token: refresh, refreshes: () => count };
}

describe("chaos: single-flight OAuth refresh races", () => {
  test("twenty concurrent callers trigger exactly one refresh", async () => {
    const source = tokenSource(15);

    const tokens = await Promise.all(Array.from({ length: 20 }, () => source.token()));

    expect(source.refreshes()).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a later refresh runs again after the first settles", async () => {
    const source = tokenSource(5);

    await source.token();
    await source.token();
    expect(source.refreshes()).toBe(2);
  });

  test("a failed refresh is shared by the concurrently waiting callers", async () => {
    const source = tokenSource(10, true);

    const results = await Promise.allSettled(Array.from({ length: 6 }, () => source.token()));

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(source.refreshes()).toBe(1);
  });

  test("the next call after a failure starts a fresh refresh", async () => {
    const source = tokenSource(5, true);

    await expect(source.token()).rejects.toThrow(/refresh failed/);
    const token = await source.token();

    expect(token).toBe("token-2");
    expect(source.refreshes()).toBe(2);
  });

  test("requests issued during a refresh reuse the same access token", async () => {
    const mock = startMock(() => json({ ok: true }));
    const source = tokenSource(15);
    const client = new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 0 });

    const token = await source.token();
    await Promise.all([
      client.getApp({}, { headers: { Authorization: `Bearer ${token}` } }),
      client.listApps({}, { headers: { Authorization: `Bearer ${token}` } }),
      client.getServers({}, { headers: { Authorization: `Bearer ${token}` } }),
    ]);

    expect(source.refreshes()).toBe(1);
    expect(mock.hits).toHaveLength(3);
    expect(new Set(mock.hits.map((hit) => hit.auth))).toEqual(new Set([`Bearer ${token}`]));
  });

  test("a 401 mid-flight triggers one refresh for all in-flight callers", async () => {
    const mock = startMock((_hit, index) =>
      index < 2 ? json({ __type: "ExpiredToken" }, 401) : json({ ok: true })
    );
    const client = new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const source = tokenSource(10);

    const callOnce = async (): Promise<string> => {
      const token = await source.token();
      await client.getApp({}, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {
        return undefined;
      });
      return token;
    };

    const settled = await Promise.all([callOnce(), callOnce(), callOnce()]);

    expect(source.refreshes()).toBe(1);
    expect(new Set(settled).size).toBe(1);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("retries a flaky tool call through the SDK transport", async () => {
    const mock = startMock((_hit, index) =>
      index === 0
        ? new Response("busy", { status: 429, headers: { "Retry-After": "0" } })
        : json({ apps: [{ appId: "app-1" }] })
    );
    const client = new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 1 });

    const res = (await callTool("ListApps", { maxResults: 2 }, client)) as {
      apps?: Array<{ appId?: string }>;
    };

    expect(res.apps?.[0]?.appId).toBe("app-1");
    expect(mock.hits).toHaveLength(2);
    expect(mock.hits[0]?.target).toBe(`${TARGET_PREFIX}.ListApps`);
  });

  test("propagates a terminal API error out of a tool handler", async () => {
    const mock = startMock(() => json({ __type: "ServerDoesNotExist" }, 404));
    const client = new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 0 });

    let caught: unknown;
    try {
      await callTool("GetServers", {}, client);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SmsApiError);
    expect((caught as SmsApiError).status).toBe(404);
  });

  test("rejects a schema-invalid tool input before any request is sent", async () => {
    const mock = startMock(() => json({}));
    const client = new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 0 });

    await expect(callTool("GetReplicationRuns", { maxResults: 0 }, client)).rejects.toThrow();
    await expect(callTool("NotifyAppValidationOutput", { appId: "nope" }, client)).rejects.toThrow();
    expect(mock.hits).toHaveLength(0);
  });

  test("dispatches every tool whose schema accepts an empty object", async () => {
    const mock = startMock(() => json({}));
    const client = new SmsClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const { MCP_TOOLS } = await import("../src/mcp");
    const emptySafe = MCP_TOOLS.filter((tool) => tool.inputSchema.safeParse({}).success);

    expect(emptySafe.length).toBeGreaterThan(10);
    for (const tool of emptySafe) {
      await callTool(tool.name, {}, client);
    }
    expect(mock.hits).toHaveLength(emptySafe.length);
  });
});
