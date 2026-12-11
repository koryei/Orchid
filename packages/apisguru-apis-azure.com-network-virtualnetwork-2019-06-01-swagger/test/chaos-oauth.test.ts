import { describe, expect, test } from "bun:test";
import type { FetchLike } from "../src/client";
import { SingleFlightTokenSource, createAuthFetch } from "../src/oauth";

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("OAuth single-flight token source", () => {
  test("concurrent get() calls collapse into one provider call", async () => {
    const gate = deferred<string>();
    let calls = 0;
    const source = new SingleFlightTokenSource(async () => {
      calls += 1;
      return gate.promise;
    });
    const pending = [source.get(), source.get(), source.get(), source.get()];
    gate.resolve("token-1");
    const results = await Promise.all(pending);
    expect(results).toEqual(["token-1", "token-1", "token-1", "token-1"]);
    expect(calls).toBe(1);
    expect(source.providerCalls).toBe(1);
  });

  test("concurrent refresh() calls share a single in-flight refresh", async () => {
    const gate = deferred<string>();
    let calls = 0;
    const source = new SingleFlightTokenSource(
      async () => {
        calls += 1;
        return gate.promise;
      },
      { initialToken: "token-0" }
    );
    const refreshes = [source.refresh(), source.refresh(), source.refresh()];
    gate.resolve("token-2");
    expect(await Promise.all(refreshes)).toEqual(["token-2", "token-2", "token-2"]);
    expect(calls).toBe(1);
    expect(source.peek()).toBe("token-2");
  });

  test("refreshIfCurrent returns the rotated token without a second refresh", async () => {
    let calls = 0;
    const source = new SingleFlightTokenSource(
      async () => {
        calls += 1;
        return `fresh-${calls}`;
      },
      { initialToken: "token-1" }
    );
    const rotated = await source.refreshIfCurrent("token-0");
    expect(rotated).toBe("token-1");
    expect(calls).toBe(0);
  });

  test("refreshIfCurrent refreshes when the used token is current", async () => {
    let calls = 0;
    const source = new SingleFlightTokenSource(
      async () => {
        calls += 1;
        return `fresh-${calls}`;
      },
      { initialToken: "token-1" }
    );
    await expect(source.refreshIfCurrent("token-1")).resolves.toBe("fresh-1");
    expect(calls).toBe(1);
  });

  test("a rejected refresh clears the in-flight slot so the next call retries", async () => {
    let calls = 0;
    const source = new SingleFlightTokenSource(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("token endpoint unavailable");
      }
      return "token-ok";
    });
    await expect(source.get()).rejects.toThrow("token endpoint unavailable");
    await expect(source.get()).resolves.toBe("token-ok");
    expect(calls).toBe(2);
  });

  test("cached tokens never hit the provider again", async () => {
    let calls = 0;
    const source = new SingleFlightTokenSource(async () => {
      calls += 1;
      return "cached";
    });
    await source.get();
    await source.get();
    await source.get();
    expect(calls).toBe(1);
  });
});

describe("OAuth refresh race through fetch", () => {
  test("concurrent 401 responses trigger exactly one refresh", async () => {
    const gate = deferred<string>();
    let tokenCalls = 0;
    const tokens = new SingleFlightTokenSource(
      async () => {
        tokenCalls += 1;
        return gate.promise;
      },
      { initialToken: "stale" }
    );
    const seen: string[] = [];
    const base: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return auth === "Bearer fresh" ? json({ ok: true }) : json({ message: "expired" }, 401);
    };
    const authFetch = createAuthFetch(base, tokens);
    const pending = [authFetch("https://api.test/a"), authFetch("https://api.test/b")];
    gate.resolve("fresh");
    const responses = await Promise.all(pending);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(tokenCalls).toBe(1);
    expect(seen.filter((value) => value === "Bearer fresh")).toHaveLength(2);
  });

  test("a second 401 after refresh is returned without looping", async () => {
    let tokenCalls = 0;
    const tokens = new SingleFlightTokenSource(
      async () => {
        tokenCalls += 1;
        return `token-${tokenCalls + 1}`;
      },
      { initialToken: "token-1" }
    );
    let requests = 0;
    const base: FetchLike = async () => {
      requests += 1;
      return json({ message: "unauthorized" }, 401);
    };
    const authFetch = createAuthFetch(base, tokens);
    const response = await authFetch("https://api.test/a");
    expect(response.status).toBe(401);
    expect(requests).toBe(2);
    expect(tokenCalls).toBe(1);
  });

  test("non-401 responses are returned untouched", async () => {
    let tokenCalls = 0;
    const tokens = new SingleFlightTokenSource(async () => {
      tokenCalls += 1;
      return "token";
    });
    const base: FetchLike = async () => json({ value: [] }, 503);
    const authFetch = createAuthFetch(base, tokens);
    const response = await authFetch("https://api.test/a");
    expect(response.status).toBe(503);
    expect(tokenCalls).toBe(1);
  });

  test("a custom header name and raw scheme are honoured", async () => {
    const tokens = new SingleFlightTokenSource(async () => "raw-key", { initialToken: "raw-key" });
    let captured = "";
    const base: FetchLike = async (_input, init) => {
      captured = new Headers(init?.headers).get("X-Api-Key") ?? "";
      return json({ ok: true });
    };
    const authFetch = createAuthFetch(base, tokens, { headerName: "X-Api-Key", scheme: "" });
    await authFetch("https://api.test/a", { method: "POST" });
    expect(captured).toBe("raw-key");
  });

  test("existing request headers survive the credential injection", async () => {
    const tokens = new SingleFlightTokenSource(async () => "token", { initialToken: "token" });
    let accept = "";
    let method = "";
    const base: FetchLike = async (_input, init) => {
      const headers = new Headers(init?.headers);
      accept = headers.get("Accept") ?? "";
      method = init?.method ?? "";
      return json({ ok: true });
    };
    const authFetch = createAuthFetch(base, tokens);
    await authFetch("https://api.test/a", {
      method: "PUT",
      headers: { Accept: "application/json" },
    });
    expect(accept).toBe("application/json");
    expect(method).toBe("PUT");
  });
});
