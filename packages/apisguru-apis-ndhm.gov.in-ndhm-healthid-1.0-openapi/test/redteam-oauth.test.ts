import { afterEach, describe, expect, test } from "bun:test";
import { HealthIdClient } from "../src/client";
import { json, startMock, type MockHandle } from "./mock-server";

let handle: MockHandle | null = null;

function serve(reply: Parameters<typeof startMock>[0]): MockHandle {
  const mock = startMock(reply);
  handle = mock;
  return mock;
}

afterEach(() => {
  handle?.stop();
  handle = null;
});

describe("concurrent OAuth refresh races", () => {
  test("a rejected refresh is shared by every concurrent caller and retried later", async () => {
    const mock = serve(() => json({ ok: true }));
    let attempts = 0;
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          await new Promise((resolve) => setTimeout(resolve, 2));
          throw new Error("refresh endpoint down");
        }
        return "recovered-token";
      },
    });
    const results = await Promise.allSettled([client.getCert(), client.getCert(), client.getCert()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    const recovered = await client.getCert();
    expect(recovered).toEqual({ ok: true } as unknown as string);
    expect(attempts).toBe(2);
    expect(mock.calls[mock.calls.length - 1]?.headers.get("X-Token")).toBe("recovered-token");
  });

  test("concurrent 401s perform at most two refreshes and never thrash", async () => {
    const mock = serve((call) => (call.headers.get("X-Token") === "token-1" ? json({}, 401) : json({ ok: true })));
    let refreshes = 0;
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      getToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getAccount(), client.getAccount(), client.getAccount(), client.getAccount()]);
    expect(refreshes).toBe(2);
  });

  test("a refresh failure never leaks the previous token into the error", async () => {
    const mock = serve(() => json({ message: "expired" }, 401));
    const client = new HealthIdClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 1,
      getToken: async () => {
        throw new Error("refresh failed");
      },
    });
    const error = await client.getCert().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("refresh failed");
      expect(error.message).not.toContain("token-");
    }
  });

  test("an explicit per-call token is still single-line validated under concurrency", async () => {
    const mock = serve(() => json({ ok: true }));
    const client = new HealthIdClient({ baseUrl: mock.baseUrl });
    const attacker = "tok\r\nX-Evil: 1";
    const results = await Promise.allSettled([
      client.getCert({ token: attacker }),
      client.getCert({ token: "clean" }),
      client.getCert({ token: attacker }),
    ]);
    expect(results.filter((entry) => entry.status === "rejected")).toHaveLength(2);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});
