import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, GraphClient, createTokenProvider } from "../src/client";
import { createMcpTools } from "../src/mcp";
import { TENANT, json, makeClient, startChaosServer, type ChaosHandle } from "./chaos-server";

const chaos: ChaosHandle = startChaosServer();

afterAll(() => {
  chaos.stop();
});

/** Token source that counts acquisitions and can be released on demand. */
function controlledSource(): {
  acquire: (signal?: AbortSignal) => Promise<string>;
  acquisitions: () => number;
  release: (token: string) => void;
  fail: (error: Error) => void;
  signals: (AbortSignal | undefined)[];
} {
  let count = 0;
  const waiters: { resolve: (token: string) => void; reject: (error: Error) => void }[] = [];
  const signals: (AbortSignal | undefined)[] = [];
  return {
    acquire: (signal?: AbortSignal) => {
      count += 1;
      signals.push(signal);
      return new Promise<string>((resolve, reject) => {
        waiters.push({ resolve, reject });
      });
    },
    acquisitions: () => count,
    release: (token: string) => {
      const next = waiters.shift();
      next?.resolve(token);
    },
    fail: (error: Error) => {
      const next = waiters.shift();
      next?.reject(error);
    },
    signals,
  };
}

function respond(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("chaos: OAuth single-flight refresh", () => {
  test("twelve concurrent callers share a single acquisition", async () => {
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const pending = Array.from({ length: 12 }, () => provider.getToken());
    expect(source.acquisitions()).toBe(1);
    source.release("token-1");
    const tokens = await Promise.all(pending);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(source.acquisitions()).toBe(1);
  });

  test("the cached token is reused for later sequential callers", async () => {
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const first = provider.getToken();
    source.release("token-1");
    await first;
    await expect(provider.getToken()).resolves.toBe("token-1");
    expect(source.acquisitions()).toBe(1);
  });

  test("invalidate discards the cache and forces a fresh acquisition", async () => {
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const first = provider.getToken();
    source.release("token-1");
    await first;
    provider.invalidate();
    const second = provider.getToken();
    expect(source.acquisitions()).toBe(2);
    source.release("token-2");
    await expect(second).resolves.toBe("token-2");
  });

  test("a refresh in flight when invalidated cannot restore the stale token", async () => {
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const stale = provider.getToken();
    provider.invalidate();
    source.release("stale-token");
    await expect(stale).resolves.toBe("stale-token");
    const fresh = provider.getToken();
    expect(source.acquisitions()).toBe(2);
    source.release("fresh-token");
    await expect(fresh).resolves.toBe("fresh-token");
  });

  test("a failed refresh rejects every concurrent waiter and does not poison later calls", async () => {
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const waiters = [provider.getToken(), provider.getToken(), provider.getToken()];
    expect(source.acquisitions()).toBe(1);
    source.fail(new Error("refresh failed"));
    const outcomes = await Promise.allSettled(waiters);
    expect(outcomes.every((entry) => entry.status === "rejected")).toBe(true);
    const retry = provider.getToken();
    expect(source.acquisitions()).toBe(2);
    source.release("recovered");
    await expect(retry).resolves.toBe("recovered");
  });

  test("the abort signal is forwarded to the acquisition", async () => {
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const controller = new AbortController();
    const pending = provider.getToken(controller.signal);
    expect(source.signals[0]).toBe(controller.signal);
    source.release("token-1");
    await pending;
  });

  test("concurrent SDK and MCP calls share one token and one Authorization header", async () => {
    chaos.reset();
    chaos.state.fallback = json({ value: [] });
    const source = controlledSource();
    const provider = createTokenProvider(source.acquire);
    const client = makeClient(chaos, { tokenProvider: provider });
    const tools = createMcpTools(client);
    const listUsers = tools.find((entry) => entry.name === "users_list");
    if (!listUsers) {
      throw new Error("users_list tool missing");
    }
    const pending = [client.listUsers(), client.listGroups(), listUsers.handler({}), client.listDomains()];
    expect(source.acquisitions()).toBe(1);
    source.release("shared-token");
    await Promise.all(pending);
    expect(chaos.state.hits).toHaveLength(4);
    for (const hit of chaos.state.hits) {
      expect(hit.auth).toBe("Bearer shared-token");
    }
  });

  test("a retry after invalidation uses the refreshed token", async () => {
    chaos.reset();
    let provider: ReturnType<typeof createTokenProvider> | undefined;
    let calls = 0;
    const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      const url = new URL(String(input));
      chaos.state.hits.push({
        method: init?.method ?? "GET",
        path: url.pathname,
        search: url.search,
        body: null,
        auth: new Headers(init?.headers).get("authorization"),
      });
      if (calls === 1) {
        provider?.invalidate();
        return respond({ "odata.error": { code: "throttled" } }, 429, { "Retry-After": "0" });
      }
      return respond({ value: [] });
    };
    const tokenSource = controlledSource();
    provider = createTokenProvider(tokenSource.acquire);
    const client = new GraphClient({
      fetch: fetchImpl,
      tenantId: TENANT,
      tokenProvider: provider,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const pending = client.listGroups();
    tokenSource.release("token-1");
    setTimeout(() => tokenSource.release("token-2"), 10);
    await pending;
    expect(chaos.state.hits).toHaveLength(2);
    expect(chaos.state.hits[0]?.auth).toBe("Bearer token-1");
    expect(chaos.state.hits[1]?.auth).toBe("Bearer token-2");
    expect(tokenSource.acquisitions()).toBe(2);
  });

  test("tokens are redacted from errors raised during a refresh race", async () => {
    chaos.reset();
    chaos.state.fallback = json({ message: "unauthorized" }, 401);
    const secret = "race-secret-token";
    const provider = createTokenProvider(async () => secret);
    const client = makeClient(chaos, { tokenProvider: provider });
    const error: unknown = await client.getUser("u-1").catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("HTTP 401");
  });
});

describe("chaos: stateful mock server", () => {
  test("scripted responses are consumed in order and then fall back", async () => {
    chaos.reset();
    chaos.state.queue = [json({ value: [{ objectId: "a" }] }), json({ value: [{ objectId: "b" }] })];
    chaos.state.fallback = json({ value: [{ objectId: "c" }] });
    const client = makeClient(chaos);
    const first = await client.listUsers();
    const second = await client.listUsers();
    const third = await client.listUsers();
    expect(first.value?.[0]?.objectId).toBe("a");
    expect(second.value?.[0]?.objectId).toBe("b");
    expect(third.value?.[0]?.objectId).toBe("c");
    expect(chaos.state.hits).toHaveLength(3);
  });

  test("the mock records method, path, query and authorization per request", async () => {
    chaos.reset();
    const client = makeClient(chaos, { accessToken: "recorded-token" });
    await client.deleteOAuth2PermissionGrant("grant-1");
    const hit = chaos.state.hits[0];
    expect(hit?.method).toBe("DELETE");
    expect(hit?.path).toBe(`/${TENANT}/oauth2PermissionGrants/grant-1`);
    expect(hit?.search).toContain("api-version=1.6");
    expect(hit?.auth).toBe("Bearer recorded-token");
  });
});
