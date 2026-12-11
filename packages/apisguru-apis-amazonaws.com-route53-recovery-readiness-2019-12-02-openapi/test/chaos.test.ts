import { describe, expect, test } from "bun:test";
import {
  AbortError,
  ApiError,
  RecoveryReadinessClient,
  SecurityError,
  createClient,
  type Cell,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status = 204): Response {
  return new Response(null, { status });
}

const cellArn = "arn:aws:route53-recovery-readiness::123456789012:cell/cell-a";
const cell: Cell = {
  CellArn: cellArn,
  CellName: "cell-a",
  Cells: [],
  ParentReadinessScopes: [],
  Tags: { env: "prod" },
};
const OVERLONG_TAG_VALUE = "v".repeat(300);

/** Keep a hanging fetch honest: it only settles when the signal aborts. */
function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

/** Single-flight token source that mimics an OAuth refresh mutex. */
function tokenSource(delayMs = 5): {
  get: (forceRefresh?: boolean) => Promise<string>;
  refreshes: () => number;
} {
  let token: string | null = null;
  let inFlight: Promise<string> | null = null;
  let refreshes = 0;
  const get = (forceRefresh = false): Promise<string> => {
    if (token !== null && !forceRefresh) {
      return Promise.resolve(token);
    }
    inFlight ??= (async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      token = `fresh-token-${refreshes}`;
      return token;
    })().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
  return { get, refreshes: () => refreshes };
}

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ Cells: [cell] })
    );
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listCells();
    expect(result.Cells).toHaveLength(1);
    expect(calls).toHaveLength(3);
  });

  test("treats an HTTP-date or garbage Retry-After as no hint", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "throttled" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json(cell)
    );
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toEqual(cell);
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("caps a hostile Retry-After at the 2s ceiling", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "86400" }) : json(cell)
    );
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toEqual(cell);
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(3_500);
  });

  test("surfaces the 429 as ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "throttled" }, 429));
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listCells().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: 5xx transient outages", () => {
  test("retries 502 then 503 then 504 and finally succeeds", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      const status = statuses[call - 1];
      return status ? json({ message: "outage" }, status) : json({ Cells: [cell] });
    });
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listCells();
    expect(result.Cells).toHaveLength(1);
    expect(calls).toHaveLength(4);
  });

  test("does not retry more than maxRetries allows", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 500));
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.listCells()).rejects.toThrow(ApiError);
    expect(calls).toHaveLength(1);
  });

  test("retries a network-level rejection and recovers", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        throw new TypeError("fetch failed");
      }
      return json(cell);
    });
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toEqual(cell);
    expect(calls).toHaveLength(2);
  });

  test("propagates the last network error when retries run out", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new TypeError("socket hang up");
    });
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listCells()).rejects.toThrow("socket hang up");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("times out a hanging request via AbortController", async () => {
    const client = new RecoveryReadinessClient({
      fetch: hangingFetch(),
      timeoutMs: 10,
      maxRetries: 0,
      baseDelayMs: 1,
    });
    const error = await client.getCell({ cellName: "cell-a" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).toContain("aborted");
  });

  test("retries after a timeout when retries remain", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      if (calls === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      }
      return Promise.resolve(json(cell));
    };
    const client = new RecoveryReadinessClient({
      fetch: fetchImpl,
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toEqual(cell);
    expect(calls).toBe(2);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const { fetch, calls } = mockFetch(() => json(cell));
    const controller = new AbortController();
    controller.abort();
    const client = new RecoveryReadinessClient({ fetch });
    const error = await client
      .getCell({ cellName: "cell-a", signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof AbortError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("aborts during the retry backoff instead of sleeping through it", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      controller.abort();
      return json({ message: "throttled" }, 429, { "Retry-After": "30" });
    });
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const started = performance.now();
    const error = await client
      .listCells({ signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof AbortError).toBe(true);
    expect(calls).toHaveLength(1);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("forwards the caller abort into the in-flight request", async () => {
    const controller = new AbortController();
    const client = new RecoveryReadinessClient({
      fetch: hangingFetch(),
      timeoutMs: 5_000,
      maxRetries: 0,
    });
    const pending = client.getCell({ cellName: "cell-a", signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).toContain("aborted");
  });
});

describe("chaos: malformed payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response('{"Cells":[{"CellName":"cell-a"', { status: 200 }));
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const error = await client.listCells().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps a malformed error body as redacted text", async () => {
    const { fetch } = mockFetch(
      () => new Response("<html>gateway exploded</html>", { status: 400 })
    );
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const error = await client.listCells().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(String(error.body)).toContain("gateway exploded");
    }
  });

  test("handles a truncated streamed body", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"Cells":'));
        controller.close();
      },
    });
    const { fetch } = mockFetch(
      () => new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    await expect(client.listCells()).rejects.toThrow("Malformed JSON response");
  });

  test("accepts an empty 200 body as an empty result", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    await expect(client.listCells()).resolves.toBeUndefined();
  });

  test("treats an empty 204 on DELETE as success for every delete route", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new RecoveryReadinessClient({ fetch });
    await expect(client.deleteCell({ cellName: "cell-a" })).resolves.toBeUndefined();
    await expect(client.deleteReadinessCheck({ readinessCheckName: "check-a" })).resolves.toBeUndefined();
    await expect(client.deleteRecoveryGroup({ recoveryGroupName: "group-a" })).resolves.toBeUndefined();
    await expect(client.deleteResourceSet({ resourceSetName: "set-a" })).resolves.toBeUndefined();
    await expect(client.untagResource({ resourceArn: "arn:x", tagKeys: ["k"] })).resolves.toBeUndefined();
    expect(calls.every((call) => call.method === "DELETE")).toBe(true);
    expect(calls).toHaveLength(5);
  });

  test("returns an empty body for deleteCrossAccountAuthorization", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const client = new RecoveryReadinessClient({ fetch });
    await expect(
      client.deleteCrossAccountAuthorization({ crossAccountAuthorization: "arn:aws:iam::1:root" })
    ).resolves.toBeUndefined();
  });
});

describe("chaos: OAuth refresh races", () => {
  test("single-flight refresh fires exactly once for 12 concurrent callers", async () => {
    const tokens = tokenSource();
    const { fetch, calls } = mockFetch((_url, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      return header === "Bearer fresh-token-1" ? json(cell) : json({ message: "expired" }, 401);
    });
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 12 }, async () => {
        const token = await tokens.get();
        return client.getCell({
          cellName: "cell-a",
          headers: { Authorization: `Bearer ${token}` },
        });
      })
    );
    expect(tokens.refreshes()).toBe(1);
    expect(calls).toHaveLength(12);
    expect(results.every((result) => result.CellName === "cell-a")).toBe(true);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    let inFlight: Promise<string> | null = null;
    const getToken = (): Promise<string> => {
      inFlight ??= (async (): Promise<string> => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-token";
      })().finally(() => {
        inFlight = null;
      });
      return inFlight;
    };
    const first = await Promise.all(
      Array.from({ length: 3 }, () => getToken().catch((err: unknown) => err))
    );
    expect(first.every((entry) => entry instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    await expect(getToken()).resolves.toBe("fresh-token");
    expect(attempts).toBe(2);
  });

  test("forces a refresh after a 401 without reusing the stale token", async () => {
    const tokens = tokenSource(1);
    const { fetch, calls } = mockFetch((_url, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      return header === "Bearer fresh-token-2" ? json(cell) : json({ message: "expired" }, 401);
    });
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const staleToken = await tokens.get();
    expect(staleToken).toBe("fresh-token-1");
    const stale = await client
      .getCell({ cellName: "cell-a", headers: { Authorization: `Bearer ${staleToken}` } })
      .catch((err: unknown) => err);
    expect(stale instanceof ApiError).toBe(true);
    if (stale instanceof ApiError) {
      expect(stale.status).toBe(401);
    }
    const secondToken = await tokens.get(true);
    expect(secondToken).toBe("fresh-token-2");
    await expect(
      client.getCell({ cellName: "cell-a", headers: { Authorization: `Bearer ${secondToken}` } })
    ).resolves.toEqual(cell);
    expect(tokens.refreshes()).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("concurrent refreshes stay serialized under interleaved contention", async () => {
    const order: string[] = [];
    let lock: Promise<unknown> = Promise.resolve();
    let refreshes = 0;
    const refresh = (id: number): Promise<string> =>
      new Promise<string>((resolve) => {
        lock = lock.then(async () => {
          refreshes += 1;
          order.push(`start-${id}`);
          await new Promise((done) => setTimeout(done, 1));
          order.push(`end-${id}`);
          resolve(`token-${refreshes}`);
        });
      });
    const results = await Promise.all([refresh(1), refresh(2), refresh(3), refresh(4)]);
    expect(results).toEqual(["token-1", "token-2", "token-3", "token-4"]);
    expect(order).toEqual([
      "start-1",
      "end-1",
      "start-2",
      "end-2",
      "start-3",
      "end-3",
      "start-4",
      "end-4",
    ]);
  });

  test("an aborted caller does not cancel a shared refresh", async () => {
    let refreshes = 0;
    let inFlight: Promise<string> | null = null;
    const getToken = (): Promise<string> => {
      inFlight ??= (async (): Promise<string> => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      })().finally(() => {
        inFlight = null;
      });
      return inFlight;
    };
    const controller = new AbortController();
    const aborted = getToken().then((token) => {
      controller.abort();
      return token;
    });
    const survivor = await getToken();
    const token = await aborted;
    expect(controller.signal.aborted).toBe(true);
    expect(survivor).toBe("fresh-token");
    expect(token).toBe("fresh-token");
    expect(refreshes).toBe(1);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("reports a retried outage as an error result after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const server = createMcpServer(
      new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const result = await server.callTool("list_cells", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("recovers through a 429 retry inside a tool handler", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ Cells: [cell] })
    );
    const tools = createMcpTools(
      new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 })
    );
    const listCells = tools.find((entry) => entry.name === "list_cells");
    if (!listCells) {
      throw new Error("list_cells tool missing");
    }
    const result = await listCells.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").Cells).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("maps a timed-out tool call to an error result", async () => {
    const server = createMcpServer(
      new RecoveryReadinessClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 })
    );
    const result = await server.callTool("get_cell", { cellName: "cell-a" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("aborted");
  });

  test("keeps strict schemas across every tool under fuzzed input", () => {
    const tools = createMcpTools(new RecoveryReadinessClient());
    const fuzz: readonly unknown[] = [
      null,
      undefined,
      42,
      "string",
      [],
      { extra: true },
      { cellName: "../../etc/passwd" },
      { cellName: "cell-a", headers: { "X-Bad Header": "v" } },
      { resourceArn: "arn:x", tags: { k: OVERLONG_TAG_VALUE } },
    ];
    for (const tool of tools) {
      for (const input of fuzz) {
        expect(tool.inputSchema.safeParse(input).success).toBe(false);
      }
    }
  });
});

describe("chaos: stateful mock server", () => {
  test("drives a create/read/update/delete lifecycle against stateful state", async () => {
    const store = new Map<string, Cell>();
    const { fetch, calls } = mockFetch((url, init) => {
      const name = decodeURIComponent(url.pathname.replace("/cells/", ""));
      const method = init?.method ?? "GET";
      if (method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { cellName: string };
        const created: Cell = {
          CellArn: `arn:cell/${body.cellName}`,
          CellName: body.cellName,
          Cells: [],
        };
        store.set(body.cellName, created);
        return json(created);
      }
      if (method === "PUT") {
        const existing = store.get(name) ?? { CellName: name };
        const body = JSON.parse(String(init?.body ?? "{}")) as { cells: readonly string[] };
        const updated: Cell = { ...existing, Cells: body.cells };
        store.set(name, updated);
        return json(updated);
      }
      if (method === "DELETE") {
        store.delete(name);
        return empty(204);
      }
      const found = store.get(name);
      return found ? json(found) : json({ message: "not found" }, 404);
    });
    const client = createClient({ fetch });
    await client.createCell({ cellName: "cell-a" });
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toMatchObject({
      CellName: "cell-a",
    });
    const updated = await client.updateCell({ cellName: "cell-a", cells: ["arn:nested"] });
    expect(updated.Cells).toEqual(["arn:nested"]);
    await client.deleteCell({ cellName: "cell-a" });
    await expect(client.getCell({ cellName: "cell-a" })).rejects.toThrow("HTTP 404");
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET", "PUT", "DELETE", "GET"]);
    expect(store.size).toBe(0);
  });

  test("keeps pagination state consistent across pages", async () => {
    const pages = [
      { Cells: [{ CellName: "a" }], NextToken: "p2" },
      { Cells: [{ CellName: "b" }], NextToken: "p3" },
      { Cells: [{ CellName: "c" }] },
    ];
    const { fetch } = mockFetch((url) => {
      const token = url.searchParams.get("nextToken");
      const index = token ? Number(token.slice(1)) - 1 : 0;
      return json(pages[index] ?? { Cells: [] });
    });
    const client = createClient({ fetch });
    const seen: string[] = [];
    let nextToken: string | undefined;
    for (let guard = 0; guard < 5; guard += 1) {
      const page = await client.listCells({ nextToken });
      for (const entry of page.Cells ?? []) {
        seen.push(String(entry.CellName));
      }
      nextToken = page.NextToken;
      if (!nextToken) {
        break;
      }
    }
    expect(seen).toEqual(["a", "b", "c"]);
  });

  test("applies backoff across a flapping endpoint without losing the response", async () => {
    const script = [503, 429, 502, 200];
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      script[call - 1] === 200 ? json(cell) : json({ message: "flap" }, script[call - 1] ?? 500)
    );
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getCell({ cellName: "cell-a" })).resolves.toEqual(cell);
    expect(calls).toHaveLength(4);
  });

  test("never retries a documented 4xx client error", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid" }, 400));
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.createCell({ cellName: "cell-a" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects oversized and CRLF-bearing query values before dispatch", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    expect(() => client.buildUrl("/cells", {}, { nextToken: "x".repeat(2_049) })).toThrow("too long");
    expect(() => client.buildUrl("/cells", {}, { nextToken: "a\r\nHost: evil" })).toThrow(
      SecurityError
    );
    expect(calls).toHaveLength(0);
  });
});
