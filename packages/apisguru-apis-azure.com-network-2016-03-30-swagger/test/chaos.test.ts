import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TimeoutError, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { SingleFlight } from "../src/security";

const VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";

/** Behaviour of the next request the mock will answer. */
type Reply =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; text: string }
  | { kind: "hang" }
  | { kind: "network-error"; message: string };

interface Hit {
  url: string;
  method: string;
  authorization: string | null;
  at: number;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Reply {
  return { kind: "json", status, body, headers };
}

function httpJson(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/**
 * Stateful mock: a per-test queue of replies is consumed in order and the last
 * reply repeats, so a scenario can describe a full outage or throttle window.
 */
function statefulMock(script: Reply[]): { fetch: FetchLike; hits: Hit[] } {
  const hits: Hit[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    hits.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      at: Date.now(),
    });
    const reply = script[Math.min(index, script.length - 1)] ?? json({});
    index += 1;
    if (reply.kind === "hang") {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abort = new Error("aborted");
          abort.name = "AbortError";
          reject(abort);
        });
      });
    }
    if (reply.kind === "network-error") {
      throw new TypeError(reply.message);
    }
    if (reply.kind === "raw") {
      return new Response(reply.text, { status: reply.status, headers: { "Content-Type": "application/json" } });
    }
    return httpJson(reply.body, reply.status, reply.headers);
  };
  return { fetch: fetchImpl, hits };
}

const RG = { resourceGroupName: "rg-chaos" };

describe("chaos: rate limits and transient outages", () => {
  test("429 bursts drain then succeed, honouring Retry-After seconds", async () => {
    const mock = statefulMock([
      json({ message: "throttled" }, 429, { "Retry-After": "1" }),
      json({ message: "throttled" }, 429, { "Retry-After": "1" }),
      json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 3, baseDelayMs: 1 });
    await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ value: [] });
    expect(mock.hits).toHaveLength(3);
    const gap = (mock.hits[1]?.at ?? 0) - (mock.hits[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(900);
  });

  test("502, 503 and 504 are all retried and the second attempt wins", async () => {
    for (const status of [502, 503, 504]) {
      const mock = statefulMock([json({ message: "outage" }, status), json({ ok: true })]);
      const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 2, baseDelayMs: 1 });
      await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ ok: true });
      expect(mock.hits).toHaveLength(2);
    }
  });

  test("a 500 is not retried (only 429/502/503/504 are transient)", async () => {
    const mock = statefulMock([json({ message: "boom" }, 500)]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 2, baseDelayMs: 1 });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(500);
    expect(mock.hits).toHaveLength(1);
  });

  test("exhausted retries surface the last status and body", async () => {
    const mock = statefulMock([json({ message: "still down" }, 503)]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 2, baseDelayMs: 1 });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).body).toEqual({ message: "still down" });
    expect(mock.hits).toHaveLength(3);
  });

  test("a network failure is retried and then recovers", async () => {
    const mock = statefulMock([{ kind: "network-error", message: "socket hang up" }, json({ ok: 1 })]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ ok: 1 });
    expect(mock.hits).toHaveLength(2);
  });

  test("a persistent network failure is rethrown after the retry budget", async () => {
    const mock = statefulMock([{ kind: "network-error", message: "ECONNRESET" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("GET", VNETS, RG)).rejects.toThrow("ECONNRESET");
    expect(mock.hits).toHaveLength(2);
  });

  test("Retry-After is capped so a hostile header cannot stall for hours", async () => {
    const mock = statefulMock([json({}, 429, { "Retry-After": "86400" }), json({ done: true })]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 1 });
    const started = Date.now();
    await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ done: true });
    expect(Date.now() - started).toBeLessThan(4000);
  });

  test("a non-numeric Retry-After falls back to exponential backoff", async () => {
    const mock = statefulMock([json({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }), json({ ok: 2 })]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 1, baseDelayMs: 2 });
    await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ ok: 2 });
    expect(mock.hits).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is cut off by the per-attempt timeout", async () => {
    const mock = statefulMock([{ kind: "hang" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", timeoutMs: 20, maxRetries: 0 });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    expect((error as TimeoutError).timeoutMs).toBe(20);
    expect((error as TimeoutError).message).toBe("Request timed out after 20ms");
  });

  test("a timeout on one attempt can still be retried into a success", async () => {
    const mock = statefulMock([{ kind: "hang" }, json({ recovered: true })]);
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: "s",
      timeoutMs: 20,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ recovered: true });
    expect(mock.hits).toHaveLength(2);
  });

  test("a caller abort stops the request and is not retried", async () => {
    const mock = statefulMock([{ kind: "hang" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", timeoutMs: 5000, maxRetries: 2 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error = await client.call("GET", VNETS, RG, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    expect((error as TimeoutError).abortedByCaller).toBe(true);
    expect(mock.hits).toHaveLength(1);
  });

  test("an already-aborted signal fails before any request is sent", async () => {
    const mock = statefulMock([json({ should: "not be reached" })]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 2 });
    const controller = new AbortController();
    controller.abort();
    const error = await client.call("GET", VNETS, RG, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    expect((error as TimeoutError).abortedByCaller).toBe(true);
    expect(mock.hits).toHaveLength(0);
  });

  test("a signal that is not aborted does not interfere", async () => {
    const mock = statefulMock([json({ fine: true })]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s" });
    const controller = new AbortController();
    await expect(client.call("GET", VNETS, RG, { signal: controller.signal })).resolves.toEqual({ fine: true });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const mock = statefulMock([{ kind: "raw", status: 200, text: "{broken" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 0 });
    await expect(client.call("GET", VNETS, RG)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text in the body", async () => {
    const mock = statefulMock([{ kind: "raw", status: 400, text: "<html>bad request</html>" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 0 });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toBe("<html>bad request</html>");
  });

  test("an empty 204 body resolves to undefined", async () => {
    const mock = statefulMock([{ kind: "raw", status: 204, text: "" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s" });
    await expect(client.call("DELETE", VNETS, RG)).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const mock = statefulMock([{ kind: "raw", status: 200, text: "" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s" });
    await expect(client.call("POST", VNETS, RG)).resolves.toBeUndefined();
  });

  test("a truncated JSON array on an error status stays text", async () => {
    const mock = statefulMock([{ kind: "raw", status: 503, text: '[{"id":' }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 0 });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect((error as ApiError).body).toBe('[{"id":');
  });

  test("a JSON null body on success is preserved as null", async () => {
    const mock = statefulMock([{ kind: "raw", status: 200, text: "null" }]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s" });
    await expect(client.call("GET", VNETS, RG)).resolves.toBeNull();
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s share exactly one refresh and all retry with the new token", async () => {
    let refreshes = 0;
    let served = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      served += 1;
      if (auth === "Bearer fresh") return httpJson({ ok: true });
      return httpJson({ message: "expired" }, 401);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 2,
      refreshAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.call("GET", VNETS, RG),
      client.call("GET", VNETS, RG),
      client.call("GET", VNETS, RG),
      client.call("GET", VNETS, RG),
    ]);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }, { ok: true }]);
    expect(refreshes).toBe(1);
    expect(served).toBe(8);
    expect(client.token).toBe("fresh");
  });

  test("a 401 with no refresher configured is reported as an ApiError", async () => {
    const mock = statefulMock([json({ message: "unauthorized" }, 401)]);
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 2 });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(401);
    expect(mock.hits).toHaveLength(1);
  });

  test("a failed refresh rejects every waiting caller and clears the flight", async () => {
    let attempts = 0;
    const flight = new SingleFlight<string>(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("refresh failed");
      return "fresh";
    });
    await expect(Promise.all([flight.run(), flight.run()])).rejects.toThrow("refresh failed");
    expect(attempts).toBe(1);
    expect(await flight.run()).toBe("fresh");
  });

  test("a refresh that returns an empty token keeps the previous token", async () => {
    const mock = statefulMock([json({}, 401), json({ ok: true })]);
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 0,
      refreshAccessToken: async () => "",
    });
    await expect(client.call("GET", VNETS, RG)).resolves.toEqual({ ok: true });
    expect(client.token).toBe("stale");
  });

  test("a 401 after a refresh is not refreshed a second time", async () => {
    let refreshes = 0;
    const mock = statefulMock([json({}, 401), json({}, 401), json({}, 401)]);
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: "s",
      accessToken: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        refreshes += 1;
        return `t${refreshes}`;
      },
    });
    const error = await client.call("GET", VNETS, RG).catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(401);
    expect(refreshes).toBe(1);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a malformed 200 response becomes an isError tool result", async () => {
    const mock = statefulMock([{ kind: "raw", status: 200, text: "not json" }]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) throw new Error("missing tool");
    const result = await tool.handler({ pathParams: RG });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a timeout inside a tool handler is reported, not thrown", async () => {
    const mock = statefulMock([{ kind: "hang" }]);
    const server = createMcpServer(
      new OrchidClient({ fetch: mock.fetch, subscriptionId: "s", timeoutMs: 15, maxRetries: 0 })
    );
    const result = await server.callTool("virtual_networks_get", {
      pathParams: { ...RG, virtualNetworkName: "vn" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("an empty 204 body is serialised as null text", async () => {
    const mock = statefulMock([{ kind: "raw", status: 204, text: "" }]);
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch, subscriptionId: "s" }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_delete");
    if (!tool) throw new Error("missing tool");
    const result = await tool.handler({ pathParams: { ...RG, virtualNetworkName: "vn" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("query and body from the tool input reach the wire", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      seen.push(`${new URL(String(input)).search} ${String(init?.body ?? "")}`);
      return httpJson({ ok: true });
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, subscriptionId: "s" }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_create_or_update");
    if (!tool) throw new Error("missing tool");
    await tool.handler({
      pathParams: { ...RG, virtualNetworkName: "vn" },
      query: { $expand: "subnets" },
      body: { location: "westeurope" },
    });
    expect(seen[0]).toBe('?api-version=2016-03-30&%24expand=subnets {"location":"westeurope"}');
  });
});

describe("chaos: mock server over Bun.serve", () => {
  let server: ReturnType<typeof Bun.serve>;
  let origin = "";
  let state = 0;

  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const url = new URL(request.url);
        state += 1;
        if (url.pathname.endsWith("/throttle")) {
          return state % 3 === 0
            ? Response.json({ value: ["ok"] })
            : new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
        }
        if (url.pathname.endsWith("/outage")) {
          return new Response("{}", { status: state % 2 === 0 ? 503 : 504 });
        }
        return new Response("", { status: 204 });
      },
    });
    origin = `http://localhost:${server.port}`;
  });

  afterAll(() => {
    server.stop(true);
  });

  test("a real HTTP 429/429/200 sequence succeeds against Bun.serve", async () => {
    state = 0;
    const client = createClient({ baseUrl: origin, subscriptionId: "s", maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("GET", `${VNETS}/throttle`, RG)).resolves.toEqual({ value: ["ok"] });
  });

  test("a real 503/504 outage ends in an ApiError", async () => {
    state = 0;
    const client = createClient({ baseUrl: origin, subscriptionId: "s", maxRetries: 1, baseDelayMs: 1 });
    const error = await client.call("GET", `${VNETS}/outage`, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect([503, 504]).toContain((error as ApiError).status);
  });

  test("a real 204 from Bun.serve resolves to undefined", async () => {
    const client = createClient({ baseUrl: origin, subscriptionId: "s" });
    await expect(client.call("DELETE", `${VNETS}/gone`, RG)).resolves.toBeUndefined();
  });
});
