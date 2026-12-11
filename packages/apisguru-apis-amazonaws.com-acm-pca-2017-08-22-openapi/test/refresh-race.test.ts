/**
 * OAuth-style refresh race suite.
 *
 * A shared credential is refreshed by many concurrent requests at once; the
 * provider must collapse them onto a single refresh (single-flight) and must
 * never cache a rejected refresh.
 */
import { describe, expect, test } from "bun:test";
import { AcmPcaClient } from "../src/client";
import { SingleFlightTokenProvider } from "../src/auth";
import { callTool } from "../src/mcp";
import { createFetchStub, jsonResponse, tick } from "./helpers";

const CA_ARN =
  "arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012";

function slowRefresh(value: () => string, delayMs = 5): () => Promise<string> {
  return async () => {
    await tick(delayMs);
    return value();
  };
}

describe("token refresh races", () => {
  test("twenty concurrent callers trigger exactly one refresh", async () => {
    let issued = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      issued += 1;
      await tick(5);
      return `token-${issued}`;
    });

    const tokens = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));

    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(provider.refreshes).toBe(1);
  });

  test("a rejected refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh denied");
      }
      return "token-ok";
    });

    await expect(provider.getToken()).rejects.toThrow(/refresh denied/);
    expect(await provider.getToken()).toBe("token-ok");
    expect(provider.refreshes).toBe(2);
  });

  test("concurrent waiters all observe the same rejection", async () => {
    const provider = new SingleFlightTokenProvider(async () => {
      await tick(2);
      throw new Error("grant expired");
    });

    const results = await Promise.allSettled([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(provider.refreshes).toBe(1);
  });

  test("an expired token refreshes again while a fresh one is reused", async () => {
    let clock = 0;
    let issued = 0;
    const provider = new SingleFlightTokenProvider(
      async () => {
        issued += 1;
        return `token-${issued}`;
      },
      { ttlMs: 100, now: () => clock }
    );

    expect(await provider.getToken()).toBe("token-1");
    clock = 50;
    expect(await provider.getToken()).toBe("token-1");
    clock = 150;
    expect(await provider.getToken()).toBe("token-2");
    expect(provider.refreshes).toBe(2);
  });

  test("invalidate forces the next call to refresh", async () => {
    let issued = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      issued += 1;
      return `token-${issued}`;
    });

    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
  });

  test("client sends the refreshed bearer token on every retried attempt", async () => {
    const stub = createFetchStub((_req, index) =>
      index === 0 ? jsonResponse({}, 503) : jsonResponse({ Tags: [] })
    );
    const provider = new SingleFlightTokenProvider(slowRefresh(() => "session-token"));
    const client = new AcmPcaClient({
      fetch: stub.fetch,
      credentials: provider,
      maxRetries: 1,
      retryBaseDelayMs: 1,
    });

    await client.listTags({ CertificateAuthorityArn: CA_ARN });

    expect(stub.requests).toHaveLength(2);
    for (const request of stub.requests) {
      expect(request.authorization).toBe("Bearer session-token");
    }
    expect(provider.refreshes).toBe(1);
  });

  test("concurrent SDK calls share one refresh across the whole client", async () => {
    const stub = createFetchStub(() => jsonResponse({ Policy: "{}" }));
    let issued = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      issued += 1;
      await tick(3);
      return `token-${issued}`;
    });
    const client = new AcmPcaClient({ fetch: stub.fetch, credentials: provider });

    await Promise.all([
      client.getPolicy({ ResourceArn: CA_ARN }),
      client.getPolicy({ ResourceArn: CA_ARN }),
      client.getPolicy({ ResourceArn: CA_ARN }),
      client.getPolicy({ ResourceArn: CA_ARN }),
    ]);

    expect(issued).toBe(1);
    expect(stub.requests.every((r) => r.authorization === "Bearer token-1")).toBe(true);
  });

  test("a refresh failure prevents the request from being sent", async () => {
    const stub = createFetchStub(() => jsonResponse({}));
    const provider = new SingleFlightTokenProvider(async () => {
      throw new Error("no credentials");
    });
    const client = new AcmPcaClient({ fetch: stub.fetch, credentials: provider, maxRetries: 0 });

    await expect(client.getPolicy({ ResourceArn: CA_ARN })).rejects.toThrow(/no credentials/);
    expect(stub.requests).toHaveLength(0);
  });

  test("MCP tool handlers reuse the same single-flight credential", async () => {
    const stub = createFetchStub(() => jsonResponse({ Permissions: [] }));
    const provider = new SingleFlightTokenProvider(slowRefresh(() => "mcp-token"));
    const client = new AcmPcaClient({ fetch: stub.fetch, credentials: provider });

    await Promise.all([
      callTool("ListPermissions", { CertificateAuthorityArn: CA_ARN }, client),
      callTool("ListPermissions", { CertificateAuthorityArn: CA_ARN }, client),
    ]);

    expect(provider.refreshes).toBe(1);
    expect(stub.requests.every((r) => r.authorization === "Bearer mcp-token")).toBe(true);
  });
});
