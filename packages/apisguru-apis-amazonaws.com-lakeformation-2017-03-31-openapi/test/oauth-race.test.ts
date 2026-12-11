import { describe, expect, test } from "bun:test";
import { AUTHORIZATION_HEADER, LakeFormationClient, type AuthToken } from "../src/client";
import { startMockServer, type MockServer } from "./mock-server";

const TABLE_ARN = "arn:aws:glue:us-east-1:111122223333:table/db/orders";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** A credential provider that counts how often it was actually asked. */
function countingProvider(lifetimeMs = 60_000): {
  calls: () => number;
  token: (n: number) => AuthToken;
} {
  let calls = 0;
  return {
    calls: () => calls,
    token: (n: number) => ({
      token: `token-${n}`,
      expiresAt: Date.now() + lifetimeMs,
    }),
  };
}

describe("OAuth refresh race", () => {
  test("a single refresh serves every concurrent caller", async () => {
    const mock = startMockServer([], { kind: "json", body: { AccessKeyId: "AKIAEXAMPLE" } });
    const counter = countingProvider();
    let refreshes = 0;
    const client = new LakeFormationClient({
      baseUrl: mock.baseUrl,
      tokenProvider: {
        async getToken() {
          refreshes += 1;
          const n = refreshes;
          await delay(20);
          return counter.token(n);
        },
      },
    });

    const results = await Promise.all(
      Array.from({ length: 12 }, () => client.getTemporaryGlueTableCredentials({ TableArn: TABLE_ARN }))
    );

    expect(results).toHaveLength(12);
    expect(refreshes).toBe(1);
    expect(mock.requests).toHaveLength(12);
    for (const request of mock.requests) {
      expect(request.authorization).toBe("token-1");
    }
    mock.stop();
  });

  test("caches the credential until it expires and then refreshes once", async () => {
    const mock = startMockServer([], { kind: "json", body: {} });
    let refreshes = 0;
    const client = new LakeFormationClient({
      baseUrl: mock.baseUrl,
      tokenProvider: {
        async getToken() {
          refreshes += 1;
          return { token: `token-${refreshes}`, expiresAt: Date.now() + 15 };
        },
      },
    });

    await client.getDataLakeSettings({});
    await client.getDataLakeSettings({});
    expect(refreshes).toBe(1);

    await delay(30);
    await client.getDataLakeSettings({});
    expect(refreshes).toBe(2);
    expect(mock.requests.at(-1)?.authorization).toBe("token-2");
    mock.stop();
  });

  test("a rejected refresh is not cached: the next call retries it", async () => {
    const mock = startMockServer([], { kind: "json", body: {} });
    const attempts: number[] = [];
    const client = new LakeFormationClient({
      baseUrl: mock.baseUrl,
      tokenProvider: {
        async getToken() {
          attempts.push(attempts.length + 1);
          if (attempts.length === 1) {
            throw new Error("SAML assertion expired");
          }
          return { token: "recovered", expiresAt: Date.now() + 60_000 };
        },
      },
    });

    await expect(client.getDataLakeSettings({})).rejects.toThrow(/SAML assertion expired/);
    await client.getDataLakeSettings({});

    expect(attempts).toHaveLength(2);
    expect(mock.requests).toHaveLength(1);
    expect(mock.requests[0]?.authorization).toBe("recovered");
    mock.stop();
  });

  test("concurrent callers sharing a failing refresh all see the same rejection", async () => {
    const mock: MockServer = startMockServer([], { kind: "json", body: {} });
    let refreshes = 0;
    const client = new LakeFormationClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      tokenProvider: {
        async getToken() {
          refreshes += 1;
          await delay(10);
          throw new Error("STS unavailable");
        },
      },
    });

    const settled = await Promise.allSettled([
      client.getDataLakeSettings({}),
      client.listResources({}),
      client.listLFTags({}),
    ]);

    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
    expect(mock.requests).toHaveLength(0);
    mock.stop();
  });

  test("an explicit Authorization header wins over the provider token", async () => {
    const mock = startMockServer([], { kind: "json", body: {} });
    const client = new LakeFormationClient({
      baseUrl: mock.baseUrl,
      tokenProvider: { getToken: async () => ({ token: "provider", expiresAt: Date.now() + 1000 }) },
    });

    await client.getDataLakeSettings({}, { headers: { [AUTHORIZATION_HEADER]: "explicit" } });

    expect(mock.requests[0]?.authorization).toBe("explicit");
    mock.stop();
  });

  test("getToken rejects when no provider is configured", async () => {
    const client = new LakeFormationClient({ baseUrl: "http://127.0.0.1:1" });

    await expect(client.getToken()).rejects.toThrow(/No token provider/);
  });
});
