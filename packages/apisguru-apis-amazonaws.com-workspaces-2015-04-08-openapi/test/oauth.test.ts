import { describe, expect, test } from "bun:test";
import {
  DEFAULT_EXPIRY_SKEW_MS,
  SingleFlightCredentials,
  createAuthorizedFetch,
  type Credentials,
} from "../src/auth";

interface Deferred {
  promise: Promise<Credentials>;
  resolve: (value: Credentials) => void;
  reject: (error: unknown) => void;
}

function deferred(): Deferred {
  let resolve: (value: Credentials) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<Credentials>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function creds(token: string, expiration?: number): Credentials {
  return { accessKeyId: `AKIA-${token}`, secretAccessKey: "secret", sessionToken: token, expiration };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stubFetch(run: (init?: RequestInit) => Promise<Response>): typeof globalThis.fetch {
  return (async (_input: RequestInfo | URL, init?: RequestInit) => run(init)) as unknown as typeof globalThis.fetch;
}

describe("SingleFlightCredentials", () => {
  test("coalesces 50 concurrent refreshes into one call", async () => {
    let calls = 0;
    const gate = deferred();
    const provider = new SingleFlightCredentials(() => {
      calls += 1;
      return gate.promise;
    });

    const pending = Array.from({ length: 50 }, () => provider.resolve());
    expect(calls).toBe(1);
    gate.resolve(creds("t1"));

    const settled = await Promise.all(pending);
    expect(calls).toBe(1);
    expect(provider.refreshes).toBe(1);
    for (const item of settled) {
      expect(item.sessionToken).toBe("t1");
    }
  });

  test("reuses the cached credentials while they are fresh", async () => {
    let calls = 0;
    const provider = new SingleFlightCredentials(async () => {
      calls += 1;
      return creds(`t${calls}`, Date.now() + 600_000);
    });

    expect((await provider.resolve()).sessionToken).toBe("t1");
    expect((await provider.resolve()).sessionToken).toBe("t1");
    expect(calls).toBe(1);
  });

  test("refreshes once the credentials enter the expiry skew window", async () => {
    let now = 1_000_000;
    let calls = 0;
    const provider = new SingleFlightCredentials(
      async () => {
        calls += 1;
        return creds(`t${calls}`, now + DEFAULT_EXPIRY_SKEW_MS + 1);
      },
      { now: () => now }
    );

    await provider.resolve();
    await provider.resolve();
    expect(calls).toBe(1);
    now += 2;
    expect((await provider.resolve()).sessionToken).toBe("t2");
    expect(calls).toBe(2);
  });

  test("credentials without an expiration never expire", async () => {
    let calls = 0;
    const provider = new SingleFlightCredentials(async () => {
      calls += 1;
      return creds("eternal");
    });
    await provider.resolve();
    await provider.resolve();
    expect(calls).toBe(1);
  });

  test("invalidate forces the next resolve to refresh", async () => {
    let calls = 0;
    const provider = new SingleFlightCredentials(async () => {
      calls += 1;
      return creds(`t${calls}`, Date.now() + 600_000);
    });
    await provider.resolve();
    provider.invalidate();
    expect((await provider.resolve()).sessionToken).toBe("t2");
    expect(calls).toBe(2);
  });

  test("invalidate during an in-flight refresh does not start a second one", async () => {
    let calls = 0;
    const gate = deferred();
    const provider = new SingleFlightCredentials(() => {
      calls += 1;
      return gate.promise;
    });
    const pending = provider.resolve();
    provider.invalidate();
    const second = provider.resolve();
    gate.resolve(creds("shared"));
    expect((await pending).sessionToken).toBe("shared");
    expect((await second).sessionToken).toBe("shared");
    expect(calls).toBe(1);
  });

  test("a forceRefresh joins an already in-flight refresh", async () => {
    let calls = 0;
    const gate = deferred();
    const provider = new SingleFlightCredentials(() => {
      calls += 1;
      return gate.promise;
    });
    const first = provider.resolve();
    const forced = provider.resolve(true);
    gate.resolve(creds("shared"));
    expect((await first).sessionToken).toBe("shared");
    expect((await forced).sessionToken).toBe("shared");
    expect(calls).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let calls = 0;
    const provider = new SingleFlightCredentials(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("refresh endpoint down");
      }
      return creds("recovered");
    });

    await expect(provider.resolve()).rejects.toThrow("refresh endpoint down");
    expect((await provider.resolve()).sessionToken).toBe("recovered");
    expect(calls).toBe(2);
  });

  test("every waiter sees the same rejection", async () => {
    const gate = deferred();
    const provider = new SingleFlightCredentials(() => gate.promise);
    const waiters = [provider.resolve(), provider.resolve(), provider.resolve()];
    gate.reject(new Error("boom"));
    const outcomes = await Promise.allSettled(waiters);
    expect(outcomes.every((o) => o.status === "rejected")).toBe(true);
  });
});

describe("createAuthorizedFetch", () => {
  test("attaches the access key and session token to every request", async () => {
    const seen: Array<Record<string, string>> = [];
    const baseFetch = stubFetch(async (init) => {
      const headers = new Headers(init?.headers);
      seen.push({
        credential: headers.get("X-Amz-Credential") ?? "",
        token: headers.get("X-Amz-Security-Token") ?? "",
      });
      return new Response("{}", { status: 200 });
    });
    const provider = new SingleFlightCredentials(async () => creds("tok-1", Date.now() + 600_000));
    const authorized = createAuthorizedFetch(baseFetch, provider);

    await authorized("https://example.invalid/", { method: "POST" });
    await authorized("https://example.invalid/", { method: "POST" });
    expect(seen).toEqual([
      { credential: "AKIA-tok-1", token: "tok-1" },
      { credential: "AKIA-tok-1", token: "tok-1" },
    ]);
  });

  test("20 concurrent 401s trigger exactly one refresh", async () => {
    let refreshes = 0;
    let accepted = "tok-0";
    const provider = new SingleFlightCredentials(async () => {
      refreshes += 1;
      await sleep(5);
      accepted = `tok-${refreshes}`;
      return creds(accepted, Date.now() + 600_000);
    });
    await provider.resolve();
    accepted = "tok-2";
    const before = refreshes;
    let served = 0;
    const baseFetch = stubFetch(async (init) => {
      served += 1;
      const token = new Headers(init?.headers).get("X-Amz-Security-Token");
      if (token === accepted) {
        return new Response(JSON.stringify({ token }), { status: 200 });
      }
      return new Response("{}", { status: 401 });
    });
    const authorized = createAuthorizedFetch(baseFetch, provider);

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => authorized("https://example.invalid/", { method: "POST" }))
    );
    const tokens = await Promise.all(responses.map((r) => r.json() as Promise<{ token: string }>));
    expect(refreshes).toBe(before + 1);
    expect(served).toBe(40);
    expect(new Set(tokens.map((t) => t.token))).toEqual(new Set(["tok-2"]));
  });

  test("a 401 replay happens at most once per request", async () => {
    let served = 0;
    const baseFetch = stubFetch(async () => {
      served += 1;
      return new Response("{}", { status: 401 });
    });
    const provider = new SingleFlightCredentials(async () => creds("stale", Date.now() + 600_000));
    const authorized = createAuthorizedFetch(baseFetch, provider);

    const res = await authorized("https://example.invalid/");
    expect(res.status).toBe(401);
    expect(served).toBe(2);
  });

  test("non-401 failures are returned without replay", async () => {
    let served = 0;
    const baseFetch = stubFetch(async () => {
      served += 1;
      return new Response("down", { status: 503 });
    });
    const provider = new SingleFlightCredentials(async () => creds("tok", Date.now() + 600_000));
    const authorized = createAuthorizedFetch(baseFetch, provider);

    expect((await authorized("https://example.invalid/")).status).toBe(503);
    expect(served).toBe(1);
  });

  test("custom header names are honoured", async () => {
    let captured = "";
    const baseFetch = stubFetch(async (init) => {
      captured = new Headers(init?.headers).get("Authorization") ?? "";
      return new Response("{}", { status: 200 });
    });
    const provider = new SingleFlightCredentials(async () => creds("custom", Date.now() + 600_000));
    const authorized = createAuthorizedFetch(baseFetch, provider, { credentialHeader: "Authorization" });

    await authorized("https://example.invalid/");
    expect(captured).toBe("AKIA-custom");
  });

  test("the replay can be disabled", async () => {
    let served = 0;
    const baseFetch = stubFetch(async () => {
      served += 1;
      return new Response("{}", { status: 401 });
    });
    const provider = new SingleFlightCredentials(async () => creds("tok", Date.now() + 600_000));
    const authorized = createAuthorizedFetch(baseFetch, provider, { replayOnUnauthorized: false });

    expect((await authorized("https://example.invalid/")).status).toBe(401);
    expect(served).toBe(1);
  });
});
