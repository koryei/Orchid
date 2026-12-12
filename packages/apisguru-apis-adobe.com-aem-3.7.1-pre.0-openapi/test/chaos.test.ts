import { afterEach, describe, expect, test } from "bun:test";
import { AemClient, ApiError, createClient, sealed } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MAX_RETRY_AFTER_MS, isRetryableStatus, retryDelay } from "../src/retry";
import { SingleFlightTokenProvider } from "../src/oauth";
import { startMockServer, type MockServer } from "./mock-server";

const servers: MockServer[] = [];

function mock(behaviour: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(behaviour);
  servers.push(server);
  return server;
}

function clientFor(server: MockServer, extra: Record<string, unknown> = {}): AemClient {
  return new AemClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 200, ...extra });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("retry policy", () => {
  test("only 429/502/503/504 are retryable", () => {
    for (const status of [429, 502, 503, 504]) expect(isRetryableStatus(status)).toBe(true);
    for (const status of [200, 400, 401, 403, 404, 409, 500, 501]) expect(isRetryableStatus(status)).toBe(false);
  });

  test("Retry-After wins over linear backoff and is capped", () => {
    expect(retryDelay(0, 50, "0.01")).toBe(10);
    expect(retryDelay(1, 50, null)).toBe(100);
    expect(retryDelay(2, 50, "not-a-number")).toBe(150);
    expect(retryDelay(0, 50, "120")).toBe(MAX_RETRY_AFTER_MS);
    expect(retryDelay(0, 50, "")).toBe(50);
  });
});

describe("chaos: rate limits and transient outages", () => {
  test("honours Retry-After then succeeds after a 429", async () => {
    const server = mock((_path, hit) =>
      hit === 0 ? { status: 429, headers: { "Retry-After": "0" }, body: "slow down" } : { status: 200, body: "ok" }
    );
    const value = await clientFor(server).call<string>({ method: "GET", path: "/system/health" });
    expect(value).toBe("ok");
    expect(server.count("/system/health")).toBe(2);
  });

  test("retries a 502 gateway error", async () => {
    const server = mock((_path, hit) => (hit < 2 ? { status: 502 } : { status: 200, body: "up" }));
    expect(await clientFor(server).call<string>({ method: "GET", path: "/system/health" })).toBe("up");
    expect(server.count("/system/health")).toBe(3);
  });

  test("retries a 503 outage and then recovers", async () => {
    const server = mock((_path, hit) => (hit === 0 ? { status: 503 } : { status: 200, body: "recovered" }));
    expect(await clientFor(server).call<string>({ method: "GET", path: "/system/health" })).toBe("recovered");
  });

  test("retries a 504 timeout from the gateway", async () => {
    const server = mock((_path, hit) => (hit === 0 ? { status: 504 } : { status: 200, body: "late" }));
    expect(await clientFor(server).call<string>({ method: "GET", path: "/system/health" })).toBe("late");
  });

  test("exhausts retries and raises ApiError with the last status", async () => {
    const server = mock(() => ({ status: 503, body: "down" }));
    const error = await clientFor(server)
      .call({ method: "GET", path: "/system/health" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(server.count("/system/health")).toBe(3);
  });

  test("does not retry a 500 or a 404", async () => {
    const server = mock((_path, hit) => (hit === 0 ? { status: 500 } : { status: 404, body: "gone" }));
    const error = await clientFor(server)
      .call({ method: "GET", path: "/system/health" })
      .catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(500);
    expect(server.count("/system/health")).toBe(1);
    const second = await clientFor(server)
      .call({ method: "GET", path: "/system/health" })
      .catch((err: unknown) => err);
    expect((second as ApiError).status).toBe(404);
    expect(server.count("/system/health")).toBe(2);
  });

  test("maxRetries: 0 sends exactly one request", async () => {
    const server = mock(() => ({ status: 429, headers: { "Retry-After": "0" } }));
    await clientFor(server, { maxRetries: 0 })
      .call({ method: "GET", path: "/system/health" })
      .catch(() => undefined);
    expect(server.count("/system/health")).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    const server = mock(() => ({ status: 200, body: "late", delayMs: 400 }));
    const error = await clientFor(server, { timeoutMs: 40, maxRetries: 0 })
      .call({ method: "GET", path: "/system/health" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  test("a call succeeds when the reply arrives inside the timeout", async () => {
    const server = mock(() => ({ status: 200, body: "fast", delayMs: 5 }));
    expect(
      await clientFor(server, { timeoutMs: 500, maxRetries: 0 }).call<string>({ method: "GET", path: "/system/health" })
    ).toBe("fast");
  });

  test("caller abort stops the request without retrying", async () => {
    const server = mock(() => ({ status: 200, body: "slow", delayMs: 300 }));
    const controller = new AbortController();
    const pending = clientFor(server, { timeoutMs: 5_000, maxRetries: 3 }).call({
      method: "GET",
      path: "/system/health",
      params: { signal: controller.signal },
    });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect((error as Error).name).toBe("AbortError");
    expect(server.count("/system/health")).toBe(1);
  });

  test("abort before send fails fast", async () => {
    const server = mock(() => ({ status: 200, body: "never" }));
    const controller = new AbortController();
    controller.abort();
    await expect(
      clientFor(server).call({ method: "GET", path: "/system/health", params: { signal: controller.signal } })
    ).rejects.toThrow("aborted before it was sent");
    expect(server.count("/system/health")).toBe(0);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a 200 raises ApiError with the raw text", async () => {
    const server = mock(() => ({ status: 200, body: "{not json" }));
    const error = await clientFor(server)
      .call({ method: "GET", path: "/system/console/status-productinfo.json" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).body).toBe("{not json");
    expect(server.count("/system/console/status-productinfo.json")).toBe(1);
  });

  test("malformed JSON on an error keeps the raw text as the body", async () => {
    const server = mock(() => ({ status: 400, body: "<html>bad</html>" }));
    const error = await clientFor(server)
      .call({ method: "GET", path: "/system/console/status-productinfo.json" })
      .catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toBe("<html>bad</html>");
  });

  test("empty 204 response decodes to undefined", async () => {
    const server = mock(() => ({ status: 204 }));
    const value = await clientFor(server).call<unknown>({ method: "POST", path: "/etc/truststore" });
    expect(value).toBeUndefined();
  });

  test("empty 200 body decodes to undefined", async () => {
    const server = mock(() => ({ status: 200, body: "" }));
    expect(await clientFor(server).call<unknown>({ method: "GET", path: "/crx/packmgr/installstatus.jsp" })).toBeUndefined();
  });

  test("binary responses are read as bytes", async () => {
    const server = mock(() => ({ status: 200, body: "PK" }));
    const bytes = await clientFor(server).call<ArrayBuffer>({
      method: "GET",
      path: "/etc/packages/{group}/{name}-{version}.zip",
      params: { path: { group: "g", name: "n", version: "1" } },
    });
    expect(new TextDecoder().decode(bytes)).toBe("PK");
  });

  test("oversized JSON body is returned intact", async () => {
    const big = JSON.stringify({ items: Array.from({ length: 4_000 }, (_v, index) => ({ id: index })) });
    const server = mock(() => ({ status: 200, body: big }));
    const parsed = await clientFor(server).call<{ items: unknown[] }>({
      method: "GET",
      path: "/system/console/status-productinfo.json",
    });
    expect(parsed.items).toHaveLength(4_000);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent callers share one refresh (single flight)", async () => {
    let clock = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const provider = new SingleFlightTokenProvider({
      accessToken: "stale",
      refreshToken: "r1",
      now: () => clock,
      skewSec: 0,
      refresh: async () => {
        await gate;
        return { accessToken: "fresh", expiresInSec: 3600 };
      },
    });
    clock = 2 * 3600 * 1000;
    const waiters = Array.from({ length: 8 }, () => provider.getToken());
    expect(provider.refreshes).toBe(1);
    release();
    expect(await Promise.all(waiters)).toEqual(Array.from({ length: 8 }, () => "fresh"));
    expect(provider.refreshes).toBe(1);
  });

  test("rotating refresh token is stored from the refresh reply", async () => {
    let clock = 0;
    const seen: string[] = [];
    const provider = new SingleFlightTokenProvider({
      accessToken: "a0",
      refreshToken: "r0",
      now: () => clock,
      skewSec: 0,
      refresh: async (token) => {
        seen.push(token);
        return { accessToken: `a${seen.length}`, refreshToken: `r${seen.length}`, expiresInSec: 10 };
      },
    });
    clock = 20 * 3600 * 1000;
    expect(await provider.getToken()).toBe("a1");
    clock += 11_000;
    expect(await provider.getToken()).toBe("a2");
    expect(seen).toEqual(["r0", "r1"]);
    expect(provider.refreshes).toBe(2);
  });

  test("a failed refresh clears the in-flight slot and can be retried", async () => {
    let clock = 0;
    let attempts = 0;
    const provider = new SingleFlightTokenProvider({
      accessToken: "a0",
      refreshToken: "r0",
      now: () => clock,
      skewSec: 0,
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh endpoint down");
        return { accessToken: "a1", expiresInSec: 60 };
      },
    });
    clock = 20 * 3600 * 1000;
    const first = await provider.getToken().catch((err: unknown) => err);
    expect((first as Error).message).toBe("refresh endpoint down");
    expect(await provider.getToken()).toBe("a1");
    expect(attempts).toBe(2);
  });

  test("the skew window forces an early refresh", async () => {
    let clock = 0;
    const provider = new SingleFlightTokenProvider({
      accessToken: "a0",
      refreshToken: "r0",
      expiresInSec: 100,
      skewSec: 60,
      now: () => clock,
      refresh: async () => ({ accessToken: "a1", expiresInSec: 100 }),
    });
    clock = 39_000;
    expect(provider.isExpired()).toBe(false);
    expect(await provider.getToken()).toBe("a0");
    clock = 41_000;
    expect(provider.isExpired()).toBe(true);
    expect(await provider.getToken()).toBe("a1");
  });

  test("missing refresh implementation or token is reported clearly", async () => {
    const noRefresh = new SingleFlightTokenProvider({ accessToken: "a0", now: () => 0 });
    noRefresh.expire();
    await expect(noRefresh.getToken()).rejects.toThrow("no refresh implementation");
    const noToken = new SingleFlightTokenProvider({
      accessToken: "a0",
      now: () => 0,
      refresh: async () => ({ accessToken: "a1" }),
    });
    noToken.expire();
    await expect(noToken.getToken()).rejects.toThrow("no refresh token");
  });

  test("the SDK sends the bearer token and refreshes once across concurrent calls", async () => {
    const server = mock(() => ({ status: 200, body: "ok" }));
    let clock = 0;
    let refreshes = 0;
    const oauth = new SingleFlightTokenProvider({
      accessToken: "t0",
      refreshToken: "r0",
      now: () => clock,
      skewSec: 0,
      refresh: async () => {
        refreshes += 1;
        await Bun.sleep(5);
        return { accessToken: "t1", expiresInSec: 3600 };
      },
    });
    clock = 10 * 3600 * 1000;
    const client = clientFor(server, { oauth });
    await Promise.all(Array.from({ length: 6 }, () => client.call<string>({ method: "GET", path: "/system/health" })));
    expect(refreshes).toBe(1);
    expect(server.hits[0]?.headers.get("Authorization")).toBe("Bearer t1");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a retrying MCP tool call reports the recovered body", async () => {
    const server = mock((_path, hit) => (hit === 0 ? { status: 503 } : { status: 200, body: '{"status":"ok"}' }));
    const tools = createMcpTools(clientFor(server));
    const tool = tools.find((entry) => entry.operationId === "getAemProductInfo");
    const result = await tool?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe('{"status":"ok"}');
  });

  test("a failing MCP tool call returns an error envelope, not a throw", async () => {
    const server = mock(() => ({ status: 404, body: "missing" }));
    const tools = createMcpTools(clientFor(server));
    const tool = tools.find((entry) => entry.operationId === "getAemProductInfo");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("404");
  });

  test("strict schema rejects unknown parameters", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getAemHealthCheck");
    const parsed = tool?.inputSchema.safeParse({ tags: "a", unexpected: 1 });
    expect(parsed?.success).toBe(false);
  });

  test("server routes concurrent calls independently", async () => {
    const server = mock((path) =>
      path.endsWith("/system/health") ? { status: 200, body: "healthy" } : { status: 200, body: "page" }
    );
    const serverMcp = createMcpServer(clientFor(server));
    const [health, page] = await Promise.all([
      serverMcp.callTool("get_aem_health_check", {}),
      serverMcp.callTool("get_login_page", {}),
    ]);
    expect(health.content[0]?.text).toBe("healthy");
    expect(page.content[0]?.text).toBe("page");
  });
});

describe("chaos: guards", () => {
  test("prototype-polluting query keys are refused", () => {
    expect(() => sealed(JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>)).toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("header injection through configured headers is refused", async () => {
    const server = mock(() => ({ status: 200, body: "ok" }));
    const client = clientFor(server, { headers: { "X-Evil": "a\r\nX-Injected: 1" } });
    await expect(client.call({ method: "GET", path: "/system/health" })).rejects.toThrow("CRLF");
    expect(server.count("/system/health")).toBe(0);
  });

  test("duplicate array query values are appended, empty ones dropped", () => {
    const client = createClient({ baseUrl: "http://aem.local:4502" });
    const url = client.buildUrl("/bin/querybuilder.json", undefined, {
      path: "/content",
      "1_property": ["a", "b"],
      blank: "",
      missing: undefined,
      count: 0,
    });
    expect(url.searchParams.getAll("1_property")).toEqual(["a", "b"]);
    expect(url.searchParams.has("blank")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.get("count")).toBe("0");
  });
});
