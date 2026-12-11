import { describe, expect, test } from "bun:test";
import { KmsClient, type JsonObject, type RequestOptions } from "../src/client";
import {
  awsError,
  caught,
  createTokenIssuer,
  errorText,
  hang,
  json,
  startMock,
} from "./mock-server";

const KEY_ARN = "arn:aws:kms:us-east-2:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab";

describe("oauth: single-flight refresh", () => {
  test("concurrent callers share exactly one refresh request", async () => {
    const issuer = createTokenIssuer({ latencyMs: 5 });
    const tokens = await Promise.all([
      issuer.getToken(),
      issuer.getToken(),
      issuer.getToken(),
      issuer.getToken(),
      issuer.getToken(),
    ]);
    expect(issuer.served).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("every joined caller observes the token produced by the in-flight refresh", async () => {
    const issuer = createTokenIssuer({ latencyMs: 3 });
    const first = issuer.getToken();
    const second = issuer.getToken();
    expect(issuer.token).toBe("");
    const [a, b] = await Promise.all([first, second]);
    expect(a).toBe("token-1");
    expect(b).toBe("token-1");
    expect(issuer.token).toBe("token-1");
  });

  test("a cached token is reused until it expires", async () => {
    let clock = 0;
    const issuer = createTokenIssuer({ ttlMs: 100, latencyMs: 0, now: () => clock });
    expect(await issuer.getToken()).toBe("token-1");
    clock = 50;
    expect(await issuer.getToken()).toBe("token-1");
    expect(issuer.served).toBe(1);
    clock = 150;
    expect(await issuer.getToken()).toBe("token-2");
    expect(issuer.served).toBe(2);
  });

  test("invalidate forces the next caller to refresh once, not once per caller", async () => {
    const issuer = createTokenIssuer({ latencyMs: 2 });
    await issuer.getToken();
    issuer.invalidate();
    const raced = await Promise.all([issuer.getToken(), issuer.getToken(), issuer.getToken()]);
    expect(issuer.served).toBe(2);
    expect(new Set(raced)).toEqual(new Set(["token-2"]));
  });

  test("a failed refresh rejects every joined caller and installs no stale token", async () => {
    const issuer = createTokenIssuer({ failFirst: 1, latencyMs: 1 });
    const results = await Promise.allSettled([issuer.getToken(), issuer.getToken()]);
    expect(results.map((result) => result.status)).toEqual(["rejected", "rejected"]);
    expect(issuer.token).toBe("");
    expect(issuer.served).toBe(1);
  });

  test("the in-flight slot is cleared after a failure so the next call recovers", async () => {
    const issuer = createTokenIssuer({ failFirst: 1, latencyMs: 1 });
    await caught(() => issuer.getToken());
    const recovered = await issuer.getToken();
    expect(recovered).toBe("token-1");
    expect(issuer.served).toBe(2);
  });
});

describe("oauth: token races against live requests", () => {
  test("no request ever carries a token older than the newest installed one", async () => {
    const seen: string[] = [];
    const issuer = createTokenIssuer({ latencyMs: 2 });
    const mock = startMock((call) => {
      seen.push(call.headers.get("X-Amz-Security-Token") ?? "");
      return json({ KeyMetadata: { KeyId: "k-1" } });
    });
    const client = new KmsClient({ fetch: mock.fetch });
    const dispatch = async (index: number): Promise<unknown> => {
      const token = await issuer.getToken();
      const options: RequestOptions = { headers: { "X-Amz-Security-Token": token } };
      return client.describeKey({ KeyId: `${KEY_ARN}-${index}` }, options);
    };
    await Promise.all([dispatch(0), dispatch(1), dispatch(2), dispatch(3)]);
    expect(seen).toHaveLength(4);
    expect(new Set(seen)).toEqual(new Set(["token-1"]));
    expect(issuer.served).toBe(1);
  });

  test("per-request headers never leak between concurrent calls", async () => {
    const mock = startMock((call) => {
      const body = JSON.parse(call.body ?? "{}") as JsonObject;
      return json({
        KeyMetadata: { KeyId: String(body.KeyId) },
        Token: call.headers.get("X-Amz-Security-Token"),
      });
    });
    const client = new KmsClient({ fetch: mock.fetch, headers: { "X-Amz-Target-Alias": "base" } });
    const pending = Array.from({ length: 12 }, (_unused, index) =>
      client.describeKey(
        { KeyId: `k-${index}` },
        { headers: { "X-Amz-Security-Token": `t-${index}` } }
      )
    );
    const results = (await Promise.all(pending)) as Array<JsonObject & { Token?: string }>;
    for (const result of results) {
      const index = String((result.KeyMetadata as JsonObject | undefined)?.KeyId).slice(2);
      expect(result.Token).toBe(`t-${index}`);
    }
    expect(mock.calls.every((call) => call.headers.get("X-Amz-Target-Alias") === "base")).toBe(true);
  });

  test("an expired-token 401 triggers one refresh and a clean retry", async () => {
    const issuer = createTokenIssuer({ latencyMs: 1 });
    const seen: string[] = [];
    let rejectNext = true;
    const mock = startMock((call) => {
      const token = call.headers.get("X-Amz-Security-Token") ?? "";
      seen.push(token);
      if (rejectNext) {
        rejectNext = false;
        return awsError("ExpiredTokenException", "token expired", 401);
      }
      return json({ KeyId: KEY_ARN, Plaintext: "cGxhaW4=" });
    });
    const client = new KmsClient({ fetch: mock.fetch });
    const withToken = async (): Promise<JsonObject> => {
      const token = await issuer.getToken();
      return (await client.decrypt(
        { CiphertextBlob: "Y2lwaGVy" },
        { headers: { "X-Amz-Security-Token": token } }
      )) as JsonObject;
    };
    const call = async (): Promise<JsonObject> => {
      try {
        return await withToken();
      } catch (error) {
        if (errorText(error).includes("HTTP 401")) {
          issuer.invalidate();
          return withToken();
        }
        throw error;
      }
    };
    const result = await call();
    expect(result.Plaintext).toBe("cGxhaW4=");
    expect(seen).toEqual(["token-1", "token-2"]);
    expect(issuer.served).toBe(2);
  });

  test("aborting one concurrent request leaves the others untouched", async () => {
    const mock = startMock((call) => {
      const body = JSON.parse(call.body ?? "{}") as JsonObject;
      if (String(body.KeyId) === "slow") {
        return hang(call.signal);
      }
      return json({ KeyMetadata: { KeyId: String(body.KeyId) } });
    });
    const client = new KmsClient({ fetch: mock.fetch, timeoutMs: 10, maxRetries: 0 });
    const slow = caught(() => client.describeKey({ KeyId: "slow" }));
    const fast = client.describeKey({ KeyId: "fast" });
    const [slowResult, fastResult] = await Promise.all([slow, fast]);
    expect(errorText(slowResult)).toMatch(/abort|timeout/i);
    expect(fastResult.KeyMetadata?.KeyId).toBe("fast");
  });

  test("tokens and secrets never appear in error messages", async () => {
    const secret = "SECRET-SESSION-TOKEN-abc123";
    const mock = startMock(() =>
      awsError("AccessDeniedException", `denied for token ${secret}`, 403)
    );
    const client = new KmsClient({
      fetch: mock.fetch,
      headers: { "X-Amz-Security-Token": secret },
    });
    const error = await caught(() => client.describeKey({ KeyId: KEY_ARN }));
    expect(errorText(error)).not.toContain(secret);
    expect(errorText(error)).toContain("HTTP 403");
  });
});
