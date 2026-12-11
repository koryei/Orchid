import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient, TokenSource } from "../src/client";
import { startMockServer } from "./mock-server";

const SUB_ID = "00000000-0000-0000-0000-000000000000";

const server = startMockServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

const client = (overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient =>
  new OrchidClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxDelayMs: 20,
    maxRetries: 1,
    ...overrides,
  });

const deferredToken = (): { provider: () => Promise<string>; resolve: (value: string) => void } => {
  let resolveFn: (value: string) => void = () => undefined;
  const gate = new Promise<string>((resolve) => {
    resolveFn = resolve;
  });
  return { provider: () => gate, resolve: resolveFn };
};

describe("single-flight OAuth refresh", () => {
  test("concurrent requests share exactly one refresh", async () => {
    server.setScript([{ kind: "ok" }, { kind: "ok" }, { kind: "ok" }, { kind: "ok" }]);
    const deferred = deferredToken();
    let refreshes = 0;
    const shared = client({
      accessToken: () => {
        refreshes += 1;
        return deferred.provider();
      },
    });
    const pending = [
      shared.operationsList(),
      shared.clustersList(SUB_ID),
      shared.jobsList(SUB_ID),
      shared.fileServersList(SUB_ID),
    ];
    deferred.resolve("race-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(server.hits.every((hit) => hit.authorization === "Bearer race-token")).toBe(true);
  });

  test("TokenSource caches the token after the first refresh", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      return `token-${calls}`;
    });
    expect(source.isDynamic).toBe(true);
    expect(await source.get()).toBe("token-1");
    expect(await source.get()).toBe("token-1");
    expect(source.refreshCount).toBe(1);
  });

  test("TokenSource invalidate forces a new refresh", async () => {
    let calls = 0;
    const source = new TokenSource(() => {
      calls += 1;
      return `token-${calls}`;
    });
    await source.get();
    source.invalidate();
    expect(await source.get()).toBe("token-2");
  });

  test("a static token never invokes a refresh", async () => {
    const source = new TokenSource("static-token");
    expect(source.isDynamic).toBe(false);
    expect(await source.get()).toBe("static-token");
    expect(source.refreshCount).toBe(0);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let calls = 0;
    const source = new TokenSource(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new Error("refresh failed"));
      }
      return "recovered";
    });
    await expect(source.get()).rejects.toThrow("refresh failed");
    expect(await source.get()).toBe("recovered");
  });

  test("a 401 triggers one re-authentication and then succeeds", async () => {
    server.setScript([
      { kind: "status", status: 401, body: { code: "ExpiredAuthenticationToken" } },
      { kind: "ok", body: { value: [{ name: "op" }] } },
    ]);
    let issued = 0;
    const authed = client({
      accessToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    const result = await authed.operationsList();
    expect(result.value).toHaveLength(1);
    expect(issued).toBe(2);
    expect(server.hits.map((hit) => hit.authorization)).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("a 401 with a static token is not retried", async () => {
    server.setScript([{ kind: "status", status: 401 }]);
    const error = await client({ accessToken: "static" }).operationsList().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(server.hits).toHaveLength(1);
  });

  test("a repeated 401 stops after a single re-authentication", async () => {
    server.setScript([{ kind: "status", status: 401 }, { kind: "status", status: 401 }]);
    let issued = 0;
    const error = await client({
      accessToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(issued).toBe(2);
    expect(server.hits).toHaveLength(2);
  });

  test("concurrent 401 responses still refresh only once", async () => {
    server.setScript([
      { kind: "status", status: 401 },
      { kind: "status", status: 401 },
      { kind: "ok" },
      { kind: "ok" },
    ]);
    let issued = 0;
    const authed = client({
      accessToken: async () => {
        issued += 1;
        await Promise.resolve();
        return `token-${issued}`;
      },
    });
    await Promise.all([authed.operationsList(), authed.jobsList(SUB_ID)]);
    expect(issued).toBe(2);
  });

  test("the refreshed token is attached to every later request", async () => {
    server.setScript([
      { kind: "status", status: 401 },
      { kind: "ok" },
      { kind: "ok" },
    ]);
    let issued = 0;
    const authed = client({
      accessToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await authed.operationsList();
    await authed.operationsList();
    expect(issued).toBe(2);
    expect(server.hits[2]?.authorization).toBe("Bearer token-2");
  });
});
