import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { CachingTokenProvider, StaticTokenProvider } from "../src/auth";
import { RefreshGate } from "../src/security";
import { jsonResponse, rejection, StatefulMock } from "./mock-server";

/** Token service that records every renewal request. */
class TokenService {
  readonly issued: string[] = [];
  private counter = 0;
  private readonly latencyMs: number;

  constructor(latencyMs = 0) {
    this.latencyMs = latencyMs;
  }

  async issue(): Promise<string> {
    this.counter += 1;
    const token = `token-${this.counter}`;
    if (this.latencyMs > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, this.latencyMs);
      });
    }
    this.issued.push(token);
    return token;
  }
}

describe("oauth: single-flight refresh", () => {
  test("concurrent expired callers share exactly one renewal", async () => {
    const service = new TokenService(5);
    const provider = new CachingTokenProvider({ refresh: () => service.issue() });
    const tokens = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);
    expect(tokens).toEqual(["token-1", "token-1", "token-1", "token-1"]);
    expect(service.issued).toEqual(["token-1"]);
    expect(provider.refreshCount).toBe(1);
  });

  test("a warm token is served from cache without a renewal", async () => {
    const service = new TokenService();
    const provider = new CachingTokenProvider({ refresh: () => service.issue(), ttlMs: 60_000, skewMs: 0 });
    const first = await provider.getToken();
    const second = await provider.getToken();
    expect(second).toBe(first);
    expect(service.issued).toHaveLength(1);
  });

  test("an expired token triggers exactly one new renewal", async () => {
    let clock = 0;
    const service = new TokenService();
    const provider = new CachingTokenProvider({
      refresh: () => service.issue(),
      ttlMs: 1_000,
      skewMs: 0,
      now: () => clock,
    });
    expect(await provider.getToken()).toBe("token-1");
    clock = 2_000;
    expect(await provider.getToken()).toBe("token-2");
    expect(service.issued).toHaveLength(2);
  });

  test("a stale caller holding an old token does not force a second renewal", async () => {
    const service = new TokenService();
    const provider = new CachingTokenProvider({ refresh: () => service.issue(), ttlMs: 60_000, skewMs: 0 });
    const current = await provider.getToken();
    const same = await provider.refresh("stale-token");
    expect(same).toBe(current);
    expect(service.issued).toHaveLength(1);
  });

  test("a rejected current token is renewed", async () => {
    const service = new TokenService();
    const provider = new CachingTokenProvider({ refresh: () => service.issue(), ttlMs: 60_000, skewMs: 0 });
    const current = await provider.getToken();
    const renewed = await provider.refresh(current);
    expect(renewed).not.toBe(current);
    expect(service.issued).toEqual(["token-1", "token-2"]);
  });

  test("a failed renewal clears the in-flight slot so the next call retries", async () => {
    let attempts = 0;
    const provider = new CachingTokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity endpoint unavailable");
        }
        return "token-ok";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("identity endpoint unavailable");
    expect(provider.pending).toBe(false);
    expect(await provider.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe a shared renewal failure", async () => {
    const errors: string[] = [];
    const provider = new CachingTokenProvider({
      refresh: async () => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 2);
        });
        throw new Error("boom");
      },
    });
    await Promise.all(
      [0, 1, 2].map(async () => {
        const error = await rejection(provider.getToken());
        errors.push(error.message);
      })
    );
    expect(errors).toEqual(["boom", "boom", "boom"]);
    expect(provider.refreshCount).toBe(1);
  });

  test("the static provider never renews", async () => {
    const provider = new StaticTokenProvider("fixed");
    expect(await provider.getToken()).toBe("fixed");
    expect(await provider.refresh()).toBe("fixed");
  });
});

describe("oauth: refresh gate budget", () => {
  test("admits one refresh per window and refills afterwards", () => {
    let clock = 0;
    const gate = new RefreshGate(1, 100, () => clock);
    expect(gate.tryAcquire()).toBe(true);
    expect(gate.tryAcquire()).toBe(false);
    gate.release();
    expect(gate.tryAcquire()).toBe(true);
    gate.release();
    clock = 250;
    expect(gate.tryAcquire()).toBe(true);
    gate.release();
  });

  test("a burst of concurrent runs collapses to a single task", async () => {
    const gate = new RefreshGate(1, 1_000);
    let runs = 0;
    let finish: (value: string) => void = () => undefined;
    const task = (): Promise<string> => {
      runs += 1;
      return new Promise<string>((resolve) => {
        finish = resolve;
      });
    };
    const pending = [gate.run(task), gate.run(task), gate.run(task)];
    expect(runs).toBe(1);
    finish("shared");
    expect(await Promise.all(pending)).toEqual(["shared", "shared", "shared"]);
    expect(gate.pending).toBe(0);
  });

  test("a rejected shared run releases the gate", async () => {
    const gate = new RefreshGate(1, 1_000);
    await expect(
      gate.run(async () => {
        throw new Error("token endpoint 500");
      })
    ).rejects.toThrow("token endpoint 500");
    expect(gate.pending).toBe(0);
    expect(await gate.run(async () => "next")).toBe("next");
  });
});

describe("oauth: 401 handling through the SDK", () => {
  test("a 401 is surfaced once without retrying with a stale token", async () => {
    const mock = new StatefulMock(() => jsonResponse({ message: "expired token" }, 401));
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: "token-1", maxRetries: 2 });
    const error = await rejection(
      client.topicsGet({ subscriptionId: "sub", resourceGroupName: "rg", topicName: "topic1" })
    );
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(401);
    expect(mock.count).toBe(1);
  });

  test("a renewed token is used on the following request", async () => {
    const service = new TokenService();
    const provider = new CachingTokenProvider({ refresh: () => service.issue() });
    const mock = new StatefulMock((request, call) => {
      if (call === 1) {
        return jsonResponse({ message: "expired token" }, 401);
      }
      const header = request.headers.get("Authorization") ?? "";
      return header === `Bearer ${service.issued[service.issued.length - 1]}` ? jsonResponse({}) : jsonResponse({}, 401);
    });
    const first = await provider.getToken();
    const firstClient = new OrchidClient({ fetch: mock.fetch, accessToken: first, maxRetries: 0 });
    await expect(firstClient.topicTypesList()).rejects.toThrow("HTTP 401");
    const renewed = await provider.refresh(first);
    const secondClient = new OrchidClient({ fetch: mock.fetch, accessToken: renewed, maxRetries: 0 });
    await expect(secondClient.topicTypesList()).resolves.toEqual({});
    expect(mock.count).toBe(2);
    expect(mock.calls[1]?.headers.get("Authorization")).toBe(`Bearer ${renewed}`);
  });

  test("the bearer token never leaks into a thrown error message", async () => {
    const secret = "super-secret-token-value";
    const mock = new StatefulMock(() => jsonResponse({ error: `invalid token ${secret}` }, 403));
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: secret, maxRetries: 0 });
    const error = await rejection(client.topicTypesList());
    expect(error.message).not.toContain(secret);
    const body = JSON.stringify((error as ApiError).body);
    expect(body).toContain("invalid token");
  });
});
