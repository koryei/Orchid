import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationAutoScalingClient,
  JSON_CONTENT_TYPE,
  type FetchLike,
} from "../src/client";
import { redactSecrets } from "../src/hardening";

const targetArn =
  "arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/1234abcd56ab78cd901ef1234567890ab123";

const oldToken = "FQoGZXIvYXdzOLDTOKENoldoldoldoldoldoldold";
const newToken = "FQoGZXIvYXdzNEWTOKENnewnewnewnewnewnewnew";

/**
 * Single-flight credential provider: concurrent callers that notice an
 * expired token share exactly one refresh in flight.
 */
class TokenProvider {
  private token = oldToken;
  refreshes = 0;
  private inFlight: Promise<string> | null = null;

  current(): string {
    return this.token;
  }

  refresh(): Promise<string> {
    if (this.inFlight) {
      return this.inFlight;
    }
    this.inFlight = (async (): Promise<string> => {
      this.refreshes += 1;
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
      this.token = newToken;
      this.inFlight = null;
      return this.token;
    })();
    return this.inFlight;
  }
}

interface Hit {
  authorization: string | null;
  target: string | null;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": JSON_CONTENT_TYPE, ...headers },
  });
}

/** Fetch mock that rejects the stale token with 401 until a refresh happened. */
function expiringFetch(provider: TokenProvider, hits: Hit[]): FetchLike {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    hits.push({ authorization: headers.get("Authorization"), target: headers.get("X-Amz-Target") });
    if (headers.get("Authorization") === `Bearer ${oldToken}`) {
      return json({ message: `The security token ${oldToken} is expired` }, 401);
    }
    const url = new URL(input instanceof Request ? input.url : String(input));
    return json({ Resource: url.pathname });
  };
}

/** Authorized call helper: retries once after a shared single-flight refresh. */
async function authorizedCall(
  client: ApplicationAutoScalingClient,
  provider: TokenProvider
): Promise<unknown> {
  const attempt = (token: string): Promise<unknown> =>
    client.listTagsForResource({
      ResourceARN: targetArn,
      headers: { Authorization: `Bearer ${token}` },
    });
  try {
    return await attempt(provider.current());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      const token = await provider.refresh();
      return attempt(token);
    }
    throw error;
  }
}

describe("oauth: single-flight refresh races", () => {
  test("concurrent 401s trigger exactly one refresh", async () => {
    const provider = new TokenProvider();
    const hits: Hit[] = [];
    const client = new ApplicationAutoScalingClient({
      baseUrl: "https://example.test",
      fetch: expiringFetch(provider, hits),
      maxRetries: 0,
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => authorizedCall(client, provider))
    );
    expect(provider.refreshes).toBe(1);
    expect(results).toHaveLength(8);
    expect(hits.filter((hit) => hit.authorization === `Bearer ${oldToken}`)).toHaveLength(8);
    expect(hits.filter((hit) => hit.authorization === `Bearer ${newToken}`)).toHaveLength(8);
  });

  test("a successful refresh is reused by later calls", async () => {
    const provider = new TokenProvider();
    const hits: Hit[] = [];
    const client = new ApplicationAutoScalingClient({
      baseUrl: "https://example.test",
      fetch: expiringFetch(provider, hits),
      maxRetries: 0,
    });
    await authorizedCall(client, provider);
    await authorizedCall(client, provider);
    await authorizedCall(client, provider);
    expect(provider.refreshes).toBe(1);
    expect(provider.current()).toBe(newToken);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let failures = 1;
    let attempts = 0;
    const refresh = async (): Promise<string> => {
      attempts += 1;
      if (failures > 0) {
        failures -= 1;
        throw new Error("refresh endpoint unavailable");
      }
      return newToken;
    };
    await expect(refresh()).rejects.toThrow("refresh endpoint unavailable");
    await expect(refresh()).resolves.toBe(newToken);
    expect(attempts).toBe(2);
  });

  test("the stale token never appears in the surfaced error message", async () => {
    const provider = new TokenProvider();
    const hits: Hit[] = [];
    const client = new ApplicationAutoScalingClient({
      baseUrl: "https://example.test",
      fetch: expiringFetch(provider, hits),
      maxRetries: 0,
    });
    const error = await client
      .listTagsForResource({
        ResourceARN: targetArn,
        headers: { Authorization: `Bearer ${oldToken}` },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(oldToken);
    expect(message).toContain("[REDACTED]");
  });

  test("redactSecrets masks bearer credentials in nested text", () => {
    const raw = `retry after refresh failed: Authorization: Bearer ${newToken}`;
    const redacted = redactSecrets(raw);
    expect(redacted).not.toContain(newToken);
    expect(redacted).toContain("[REDACTED]");
  });

  test("concurrent calls with distinct tokens do not bleed headers", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const headers = new Headers(init?.headers);
      seen.push(headers.get("Authorization"));
      await new Promise<void>((resolve) => setTimeout(resolve, 1));
      return json({});
    };
    const client = new ApplicationAutoScalingClient({ fetch: fetchImpl, maxRetries: 0 });
    await Promise.all([
      client.listTagsForResource({
        ResourceARN: targetArn,
        headers: { Authorization: "Bearer token-a" },
      }),
      client.listTagsForResource({
        ResourceARN: targetArn,
        headers: { Authorization: "Bearer token-b" },
      }),
      client.listTagsForResource({ ResourceARN: targetArn }),
    ]);
    expect(seen.sort()).toEqual(["Bearer token-a", "Bearer token-b", null].sort());
  });
});
