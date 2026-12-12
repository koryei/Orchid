import { describe, expect, test } from "bun:test";
import { OAuthTokenSource } from "../src/auth";
import { AppRegistryClient } from "../src/client";
import { deferred, json, mockFetch, wait } from "./chaos-helpers";

describe("OAuth refresh race against the SDK", () => {
  test("a header fetched once is reused by every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const source = new OAuthTokenSource({
      fetchToken: async () => ({ accessToken: "tok-a", expiresInSec: 3600 }),
    });
    const client = new AppRegistryClient({ fetch });

    const header = await source.authorizationHeader();
    await client.getConfiguration({ headers: { Authorization: header } });
    await client.listApplications({}, { headers: { Authorization: header } });

    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-a");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-a");
    expect(source.refreshCount).toBe(1);
  });

  test("a burst of requests after expiry shares one refresh", async () => {
    const gate = deferred<void>();
    let exchanges = 0;
    const source = new OAuthTokenSource({
      skewMs: 0,
      fetchToken: async () => {
        exchanges += 1;
        await gate.promise;
        return { accessToken: `tok-${exchanges}`, expiresInSec: 0 };
      },
    });
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    const pending = Array.from({ length: 6 }, async (_unused, index) => {
      const header = await source.authorizationHeader();
      return client.getApplication(
        { application: `app-${index}` },
        { headers: { Authorization: header } }
      );
    });
    await wait(1);
    gate.resolve();
    await Promise.all(pending);

    expect(exchanges).toBe(1);
    expect(source.refreshCount).toBe(1);
    expect(calls).toHaveLength(6);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer tok-1");
    }
  });

  test("a failed refresh sends no request at all", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const source = new OAuthTokenSource({
      fetchToken: async () => {
        throw new Error("identity down");
      },
    });
    const client = new AppRegistryClient({ fetch });

    let failed = false;
    try {
      const header = await source.authorizationHeader();
      await client.getConfiguration({ headers: { Authorization: header } });
    } catch {
      failed = true;
    }

    expect(failed).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("the client constructor accepts a static authorization value", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const source = new OAuthTokenSource({
      fetchToken: async () => ({ accessToken: "static-token", expiresInSec: 3600 }),
    });
    const token = await source.getToken();
    const client = new AppRegistryClient({ fetch, authorization: `Bearer ${token}` });

    await client.getConfiguration();

    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });
});
