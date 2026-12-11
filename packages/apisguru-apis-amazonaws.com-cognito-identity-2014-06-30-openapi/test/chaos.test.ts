import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, createClient, type CognitoIdentityClient } from "../src/client";

const poolId = "us-east-1:0f0f0f0f-1111-2222-3333-444444444444";
const identityId = "us-east-1:aaaa1111-bbbb-2222-cccc-3333dddd4444";

type Step =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; text: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number };

interface Hit {
  target: string;
  body: string;
  auth: string | null;
}

interface Mock {
  url: string;
  hits: Hit[];
  stop: () => void;
}

function startMock(script: (hit: number, target: string) => Step): Mock {
  const hits: Hit[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      const target = request.headers.get("X-Amz-Target") ?? "";
      const body = await request.text();
      hits.push({ target, body, auth: request.headers.get("Authorization") });
      const step = script(hits.length, target);
      if (step.kind === "json") {
        return new Response(JSON.stringify(step.body), {
          status: step.status,
          headers: { "Content-Type": "application/x-amz-json-1.1", ...(step.headers ?? {}) },
        });
      }
      if (step.kind === "raw") {
        return new Response(step.text, { status: step.status, headers: step.headers });
      }
      if (step.kind === "empty") {
        return new Response(null, { status: step.status });
      }
      await new Promise((resolve) => setTimeout(resolve, step.ms));
      return new Response("{}", { status: 200 });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
}

let active: Mock | null = null;

function clientFor(mock: Mock, overrides: Record<string, unknown> = {}): CognitoIdentityClient {
  active = mock;
  return createClient({
    baseUrl: mock.url,
    allowPrivateHosts: true,
    baseDelayMs: 1,
    timeoutMs: 1_000,
    ...overrides,
  });
}

afterEach(() => {
  active?.stop();
  active = null;
});

describe("stateful chaos mock server", () => {
  test("429 with Retry-After is retried and the call then succeeds", async () => {
    const mock = startMock((hit) =>
      hit === 1
        ? { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } }
        : { kind: "json", status: 200, body: { IdentityId: identityId } }
    );
    const client = clientFor(mock, { maxRetries: 2 });
    await expect(client.getId({ IdentityPoolId: poolId })).resolves.toEqual({ IdentityId: identityId });
    expect(mock.hits).toHaveLength(2);
    expect(mock.hits[1]?.body).toBe(mock.hits[0]?.body);
  });

  test("exhausted 429 retries surface ApiError with the parsed body", async () => {
    const mock = startMock(() => ({
      kind: "json",
      status: 429,
      body: { __type: "TooManyRequestsException" },
      headers: { "Retry-After": "0" },
    }));
    const client = clientFor(mock, { maxRetries: 1 });
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ __type: "TooManyRequestsException" });
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const mock = startMock((hit) =>
      hit <= 2
        ? { kind: "json", status: 429, body: { message: "throttled" } }
        : { kind: "json", status: 200, body: { IdentityId: identityId } }
    );
    const client = clientFor(mock, { maxRetries: 3, baseDelayMs: 2 });
    const started = performance.now();
    const result = await client.getId({ IdentityPoolId: poolId });
    const elapsed = performance.now() - started;
    expect(result.IdentityId).toBe(identityId);
    expect(mock.hits).toHaveLength(3);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("502, 503 and 504 transient outages are all retried", async () => {
    const statuses = [502, 503, 504];
    const mock = startMock((hit) => {
      const status = statuses[hit - 1];
      if (status) {
        return { kind: "json", status, body: { message: "transient" } };
      }
      return { kind: "json", status: 200, body: { IdentityId: identityId } };
    });
    const client = clientFor(mock, { maxRetries: 3 });
    const result = await client.getId({ IdentityPoolId: poolId });
    expect(result.IdentityId).toBe(identityId);
    expect(mock.hits).toHaveLength(4);
  });

  test("500 is retried but 400 is not", async () => {
    const mock = startMock((hit) => {
      if (hit === 1) {
        return { kind: "json", status: 500, body: { message: "boom" } };
      }
      if (hit === 2) {
        return { kind: "json", status: 200, body: { IdentityId: identityId } };
      }
      return { kind: "json", status: 400, body: { __type: "InvalidParameterException" } };
    });
    const client = clientFor(mock, { maxRetries: 2 });
    await expect(client.getId({ IdentityPoolId: poolId })).resolves.toEqual({ IdentityId: identityId });
    const error = await client
      .describeIdentity({ IdentityId: identityId })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(mock.hits).toHaveLength(3);
  });

  test("exhausted 503 retries surface ApiError after the retry budget", async () => {
    const mock = startMock(() => ({ kind: "json", status: 503, body: { message: "down" } }));
    const client = clientFor(mock, { maxRetries: 2 });
    const error = await client
      .listIdentities({ IdentityPoolId: poolId, MaxResults: 5 })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.hits).toHaveLength(3);
  });

  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const mock = startMock(() => ({ kind: "hang", ms: 300 }));
    const client = clientFor(mock, { timeoutMs: 20, maxRetries: 0 });
    const started = performance.now();
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(`${error.name} ${error.message}`.toLowerCase()).toContain("abort");
    }
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("timeouts consume the retry budget before surfacing", async () => {
    const mock = startMock(() => ({ kind: "hang", ms: 300 }));
    const client = clientFor(mock, { timeoutMs: 20, maxRetries: 2 });
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(mock.hits).toHaveLength(3);
  });

  test("malformed JSON on a 200 is returned as raw text, not a crash", async () => {
    const mock = startMock(() => ({ kind: "raw", status: 200, text: '{"IdentityId": ' }));
    const client = clientFor(mock);
    const result = (await client.getId({ IdentityPoolId: poolId })) as unknown as string;
    expect(result).toBe('{"IdentityId": ');
  });

  test("malformed JSON on a retryable error is retried then surfaced", async () => {
    const mock = startMock((hit) =>
      hit === 1
        ? { kind: "raw", status: 502, text: "<html>bad gateway</html>" }
        : { kind: "raw", status: 403, text: "not json at all" }
    );
    const client = clientFor(mock, { maxRetries: 2 });
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toBe("not json at all");
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("an empty 204 resolves to undefined for a void operation", async () => {
    const mock = startMock(() => ({ kind: "empty", status: 204 }));
    const client = clientFor(mock);
    await expect(client.deleteIdentityPool({ IdentityPoolId: poolId })).resolves.toBeUndefined();
    expect(mock.hits[0]?.target).toBe("AWSCognitoIdentityService.DeleteIdentityPool");
  });

  test("an empty 200 body resolves to an empty object for typed operations", async () => {
    const mock = startMock(() => ({ kind: "empty", status: 200 }));
    const client = clientFor(mock);
    await expect(client.getId({ IdentityPoolId: poolId })).resolves.toEqual({});
  });

  test("every retry re-sends the identical payload and target", async () => {
    const mock = startMock((hit) =>
      hit <= 2 ? { kind: "json", status: 503, body: { message: "down" } } : { kind: "json", status: 200, body: {} }
    );
    const client = clientFor(mock, { maxRetries: 2 });
    await client.tagResource({
      ResourceArn: "arn:aws:cognito-identity:us-east-1:123456789012:identitypool/us-east-1:0f0f",
      Tags: { team: "orchid" },
    });
    expect(mock.hits).toHaveLength(3);
    const bodies = new Set(mock.hits.map((hit) => hit.body));
    const targets = new Set(mock.hits.map((hit) => hit.target));
    expect(bodies.size).toBe(1);
    expect(targets.size).toBe(1);
  });

  test("a 401 burst triggers exactly one single-flight refresh", async () => {
    const mock = startMock((hit) =>
      hit <= 3
        ? { kind: "json", status: 401, body: { message: "expired" } }
        : { kind: "json", status: 200, body: { IdentityId: identityId } }
    );
    const client = clientFor(mock, { maxRetries: 2 });
    client.setAuthToken("stale");
    let refreshes = 0;
    client.setRefreshCallback(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-${refreshes}`;
    });
    const results = await Promise.all([
      client.getId({ IdentityPoolId: poolId }),
      client.getId({ IdentityPoolId: poolId }),
      client.getId({ IdentityPoolId: poolId }),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
    expect(client.authToken).toBe("fresh-1");
    const lastAuth = mock.hits[mock.hits.length - 1]?.auth;
    expect(lastAuth).toBe("Bearer fresh-1");
  });

  test("a failed refresh surfaces ApiError 401 without reusing the stale token", async () => {
    const mock = startMock(() => ({ kind: "json", status: 401, body: { message: "expired" } }));
    const client = clientFor(mock, { maxRetries: 1 });
    client.setAuthToken("stale-token");
    client.setRefreshCallback(async () => {
      throw new Error("refresh endpoint down");
    });
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(client.authToken).toBe("stale-token");
  });

  test("repeated 401s never run two refreshes at the same time", async () => {
    const mock = startMock((hit) =>
      hit <= 8
        ? { kind: "json", status: 401, body: { message: "expired" } }
        : { kind: "json", status: 200, body: { IdentityId: identityId } }
    );
    const client = clientFor(mock, { maxRetries: 4 });
    let refreshes = 0;
    let inFlight = 0;
    let maxInFlight = 0;
    client.setRefreshCallback(async () => {
      refreshes += 1;
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return `token-${refreshes}`;
    });
    await Promise.all([
      client.getId({ IdentityPoolId: poolId }),
      client.getId({ IdentityPoolId: poolId }),
    ]);
    expect(maxInFlight).toBe(1);
    expect(refreshes).toBeGreaterThanOrEqual(1);
    expect(client.authToken).toBe(`token-${refreshes}`);
  });

  test("each client owns its refresh single-flight", async () => {
    const mock = startMock((hit) =>
      hit <= 2 ? { kind: "json", status: 401, body: { message: "expired" } } : { kind: "json", status: 200, body: {} }
    );
    const first = clientFor(mock, { maxRetries: 2 });
    const second = clientFor(mock, { maxRetries: 2 });
    let refreshes = 0;
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-${refreshes}`;
    };
    first.setRefreshCallback(refresh);
    second.setRefreshCallback(refresh);
    await Promise.all([
      first.getId({ IdentityPoolId: poolId }),
      second.getId({ IdentityPoolId: poolId }),
    ]);
    expect(refreshes).toBeGreaterThanOrEqual(1);
    expect(first.authToken).not.toBeNull();
    expect(second.authToken).not.toBeNull();
  });
});
