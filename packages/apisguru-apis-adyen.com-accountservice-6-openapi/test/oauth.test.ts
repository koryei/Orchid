import { describe, expect, test } from "bun:test";
import { AccountServiceClient, type AuthProvider } from "../src/client";
import { captureError, json, mockFetch } from "./helpers";

function countingAuth(delays: number[] = [10]): { auth: AuthProvider; calls: () => number } {
  let count = 0;
  const auth: AuthProvider = {
    refreshToken: (): Promise<string> => {
      count += 1;
      const delay = delays[Math.min(count - 1, delays.length - 1)] ?? 10;
      const issued = count;
      return new Promise((resolve) => {
        setTimeout(() => resolve(`token-${issued}`), delay);
      });
    },
  };
  return { auth, calls: () => count };
}

describe("OAuth token handling", () => {
  test("concurrent requests share a single token refresh", async () => {
    const { auth, calls } = countingAuth([15]);
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch, auth });

    await Promise.all([
      client.getAccountHolder({ accountHolderCode: "AH1" }),
      client.getAccountHolder({ accountHolderCode: "AH2" }),
      client.getAccountHolder({ accountHolderCode: "AH3" }),
      client.getAccountHolder({ accountHolderCode: "AH4" }),
      client.getAccountHolder({ accountHolderCode: "AH5" }),
    ]);

    expect(calls()).toBe(1);
  });

  test("the refreshed token is reused for later requests", async () => {
    const { auth, calls } = countingAuth();
    const { fetch, calls: requests } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch, auth });

    await client.closeAccount({ accountCode: "AC1" });
    await client.closeAccount({ accountCode: "AC2" });
    await client.closeAccount({ accountCode: "AC3" });

    expect(calls()).toBe(1);
    for (const call of requests) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 invalidates the token and retries once with a fresh one", async () => {
    const { auth, calls } = countingAuth();
    let attempt = 0;
    const { fetch, calls: requests } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? json({ errorType: "unauthorized" }, 401) : json({ ok: true });
    });
    const client = new AccountServiceClient({ fetch, auth, maxRetries: 0 });

    expect((await client.getTaxForm({ accountHolderCode: "AH1", formType: "1099-K", year: 2021 })).ok).toBe(
      true
    );
    expect(calls()).toBe(2);
    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(requests[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a second 401 is surfaced instead of looping", async () => {
    const { auth } = countingAuth();
    const { fetch, calls } = mockFetch(() => json({ errorType: "unauthorized" }, 401));
    const client = new AccountServiceClient({ fetch, auth, maxRetries: 0 });

    const error = await captureError(() => client.closeAccount({ accountCode: "AC1" }));
    expect((error as { status?: number }).status).toBe(401);
    expect(calls).toHaveLength(2);
  });

  test("a failed refresh releases the single-flight lock", async () => {
    let attempts = 0;
    const auth: AuthProvider = {
      refreshToken: (): Promise<string> => {
        attempts += 1;
        if (attempts === 1) {
          return Promise.reject(new Error("refresh unavailable"));
        }
        return Promise.resolve("token-recovered");
      },
    };
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch, auth });

    const error = await captureError(() => client.closeAccount({ accountCode: "AC1" }));
    expect(error.message).toBe("refresh unavailable");

    expect((await client.closeAccount({ accountCode: "AC1" })).ok).toBe(true);
    expect(attempts).toBe(2);
  });

  test("an explicit Authorization header bypasses the provider", async () => {
    const { auth, calls } = countingAuth();
    const { fetch, calls: requests } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch, auth });

    await client.closeAccount({ accountCode: "AC1" }, { headers: { Authorization: "Bearer manual" } });

    expect(calls()).toBe(0);
    expect(requests[0]?.headers.get("Authorization")).toBe("Bearer manual");
  });

  test("without an auth provider no Authorization header is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch });
    await client.closeAccount({ accountCode: "AC1" });
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});
