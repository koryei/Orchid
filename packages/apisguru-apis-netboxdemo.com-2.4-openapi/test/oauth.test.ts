import { describe, expect, test } from "bun:test";
import { OAuthTokenManager } from "../src/oauth";

interface TokenCall {
  readonly body: string;
  readonly method: string;
}

function tokenServer(
  responses: readonly (() => Response | Promise<Response>)[],
  calls: TokenCall[]
): (input: string | URL | Request, init?: RequestInit) => Promise<Response> {
  let index = 0;
  return async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({ body: String(init?.body ?? ""), method: String(init?.method ?? "GET") });
    const responder = responses[Math.min(index, responses.length - 1)];
    index += 1;
    if (!responder) {
      return new Response("no responder", { status: 500 });
    }
    return responder();
  };
}

const tokenJson = (token: string, expiresIn = 3600): Response =>
  new Response(JSON.stringify({ access_token: token, expires_in: expiresIn }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

describe("OAuth refresh race", () => {
  test("concurrent callers share a single in-flight refresh", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer(
      [
        async () => {
          await delay(10);
          return tokenJson("token-1");
        },
      ],
      calls
    );
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    const tokens = await Promise.all(Array.from({ length: 12 }, () => manager.getToken()));
    expect(calls).toHaveLength(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(manager.refreshCount).toBe(1);
  });

  test("a cached token is reused without network access", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer([() => tokenJson("cached")], calls);
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    expect(await manager.getToken()).toBe("cached");
    expect(await manager.getToken()).toBe("cached");
    expect(manager.peek()).toBe("cached");
    expect(calls).toHaveLength(1);
  });

  test("invalidate forces the next caller to refresh again", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer([() => tokenJson("first"), () => tokenJson("second")], calls);
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    expect(await manager.getToken()).toBe("first");
    manager.invalidate();
    expect(manager.peek()).toBeNull();
    expect(await manager.getToken()).toBe("second");
    expect(calls).toHaveLength(2);
  });

  test("an expired token (by injected clock) triggers a refresh", async () => {
    const calls: TokenCall[] = [];
    let now = 0;
    const fetchFn = tokenServer([() => tokenJson("short", 10), () => tokenJson("long", 3600)], calls);
    const manager = new OAuthTokenManager({
      tokenUrl: "https://auth.example/token",
      refreshToken: "rt",
      fetch: fetchFn,
      now: () => now,
      skewMs: 0,
    });
    expect(await manager.getToken()).toBe("short");
    now = 9_000;
    expect(await manager.getToken()).toBe("short");
    now = 11_000;
    expect(await manager.getToken()).toBe("long");
    expect(calls).toHaveLength(2);
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer(
      [() => new Response("nope", { status: 500 }), () => tokenJson("recovered")],
      calls
    );
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    await expect(manager.getToken()).rejects.toThrow(/HTTP 500/);
    expect(manager.peek()).toBeNull();
    expect(manager.busy).toBe(false);
    expect(await manager.getToken()).toBe("recovered");
    expect(calls).toHaveLength(2);
  });

  test("concurrent callers all observe a shared failure", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer(
      [
        async () => {
          await delay(5);
          return new Response("boom", { status: 503 });
        },
      ],
      calls
    );
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    const settled = await Promise.allSettled([
      manager.getToken(),
      manager.getToken(),
      manager.getToken(),
      manager.getToken(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(manager.busy).toBe(false);
  });

  test("malformed token JSON rejects with a clear error", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer([() => new Response("{oops", { status: 200 })], calls);
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    await expect(manager.getToken()).rejects.toThrow(/malformed JSON/);
  });

  test("a response without access_token rejects", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer([() => new Response(JSON.stringify({ expires_in: 10 }), { status: 200 })], calls);
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    await expect(manager.getToken()).rejects.toThrow(/missing access_token/);
  });

  test("the refresh grant posts form data with the refresh token", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer([() => tokenJson("t")], calls);
    const manager = new OAuthTokenManager({
      tokenUrl: "https://auth.example/token",
      refreshToken: "refresh-abc",
      clientId: "orchid",
      fetch: fetchFn,
    });
    await manager.getToken();
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("grant_type")).toBe("refresh_token");
    expect(form.get("refresh_token")).toBe("refresh-abc");
    expect(form.get("client_id")).toBe("orchid");
  });

  test("busy is true only while a refresh is in flight", async () => {
    const calls: TokenCall[] = [];
    const fetchFn = tokenServer(
      [
        async () => {
          await delay(10);
          return tokenJson("t");
        },
      ],
      calls
    );
    const manager = new OAuthTokenManager({ tokenUrl: "https://auth.example/token", refreshToken: "rt", fetch: fetchFn });
    const pending = manager.getToken();
    expect(manager.busy).toBe(true);
    await pending;
    expect(manager.busy).toBe(false);
  });

  test("a refresh after expiry during a race still yields one network call per window", async () => {
    const calls: TokenCall[] = [];
    let now = 0;
    const fetchFn = tokenServer([() => tokenJson("w1", 10), () => tokenJson("w2", 10)], calls);
    const manager = new OAuthTokenManager({
      tokenUrl: "https://auth.example/token",
      refreshToken: "rt",
      fetch: fetchFn,
      now: () => now,
      skewMs: 0,
    });
    await Promise.all([manager.getToken(), manager.getToken()]);
    now = 20_000;
    const second = await Promise.all([manager.getToken(), manager.getToken(), manager.getToken()]);
    expect(second).toEqual(["w2", "w2", "w2"]);
    expect(calls).toHaveLength(2);
  });
});
