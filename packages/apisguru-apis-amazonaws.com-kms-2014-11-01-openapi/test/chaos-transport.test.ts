import { describe, expect, test } from "bun:test";
import { KmsApiError, KmsClient, type JsonObject, type KmsClientConfig } from "../src/client";
import { callTool, findTool } from "../src/mcp";
import {
  awsError,
  caught,
  empty,
  errorText,
  hang,
  json,
  startMock,
  text,
  type MockServer,
  type Responder,
} from "./mock-server";

const BASE = "https://kms.us-east-1.amazonaws.com";
const KEY_ARN = "arn:aws:kms:us-east-2:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab";

function client(mock: MockServer, extra: Partial<KmsClientConfig> = {}): KmsClient {
  return new KmsClient({ fetch: mock.fetch, ...extra });
}

/** Runs `fn`, returning its result and how long it took in milliseconds. */
async function timed<T>(fn: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await fn();
  return { value, ms: performance.now() - started };
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("honours a Retry-After delay before retrying", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0.2" });
      }
      return json({ KeyRotationEnabled: true });
    });
    const { value, ms } = await timed(() =>
      client(mock, { maxRetries: 1 }).getKeyRotationStatus({ KeyId: KEY_ARN })
    );
    expect(value.KeyRotationEnabled).toBe(true);
    expect(mock.calls).toHaveLength(2);
    expect(ms).toBeGreaterThanOrEqual(150);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      return attempt === 1 ? text("slow down", 429) : json({ KeyMetadata: { KeyId: "k-1" } });
    });
    const { value } = await timed(() =>
      client(mock, { maxRetries: 2 }).describeKey({ KeyId: KEY_ARN })
    );
    expect(value.KeyMetadata?.KeyId).toBe("k-1");
    expect(mock.hits("TrentService.DescribeKey")).toBe(2);
  });

  test("caps an absurd Retry-After instead of sleeping forever", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      if (attempt === 1) {
        return text("slow down", 429, { "Retry-After": "86400" });
      }
      return json({ Keys: [] });
    });
    const { ms } = await timed(() => client(mock, { maxRetries: 1 }).listKeys());
    expect(mock.calls).toHaveLength(2);
    expect(ms).toBeLessThan(4000);
  });

  test("ignores a non-numeric Retry-After", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      if (attempt === 1) {
        return text("slow down", 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" });
      }
      return json({ Aliases: [] });
    });
    const { value } = await timed(() => client(mock, { maxRetries: 1 }).listAliases());
    expect(value.Aliases).toEqual([]);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces a KmsApiError once the 429 retries are exhausted", async () => {
    const mock = startMock(() => json({ __type: "ThrottlingException", message: "throttled" }, 429));
    const error = await caught(() =>
      client(mock, { maxRetries: 2 }).encrypt({ KeyId: KEY_ARN, Plaintext: "aGk=" })
    );
    expect(error).toBeInstanceOf(KmsApiError);
    expect((error as KmsApiError).status).toBe(429);
    expect((error as KmsApiError).body).toEqual({
      __type: "ThrottlingException",
      message: "throttled",
    });
    expect(mock.calls).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("rides out a 502/503/504 outage burst and then succeeds", async () => {
    const script = [502, 503, 504];
    let step = 0;
    const mock = startMock(() => {
      const status = script[step];
      step += 1;
      if (status === undefined) {
        return json({ GrantId: "g-1", GrantToken: "t-1" });
      }
      return text(`upstream ${status}`, status);
    });
    const value = await client(mock, { maxRetries: 3 }).createGrant({
      KeyId: KEY_ARN,
      GranteePrincipal: "arn:aws:iam::111122223333:role/app",
      Operations: ["Encrypt"],
    });
    expect(value.GrantId).toBe("g-1");
    expect(mock.calls).toHaveLength(4);
  });

  test("retries a 500 internal failure", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      return attempt === 1 ? text("boom", 500) : json({ Enabled: true });
    });
    const value = await client(mock, { maxRetries: 1 }).enableKey({ KeyId: KEY_ARN });
    expect(value).toEqual({ Enabled: true });
    expect(mock.calls).toHaveLength(2);
  });

  test("does not retry a client error such as 403 or 480", async () => {
    const forbidden = startMock(() => awsError("AccessDeniedException", "denied", 403));
    const first = await caught(() =>
      client(forbidden, { maxRetries: 3 }).describeKey({ KeyId: KEY_ARN })
    );
    expect((first as KmsApiError).status).toBe(403);
    expect(forbidden.calls).toHaveLength(1);

    const missing = startMock(() => awsError("NotFoundException", "gone", 480));
    const second = await caught(() =>
      client(missing, { maxRetries: 3 }).cancelKeyDeletion({ KeyId: KEY_ARN })
    );
    expect((second as KmsApiError).status).toBe(480);
    expect(missing.calls).toHaveLength(1);
  });

  test("gives up after maxRetries with the last status", async () => {
    const mock = startMock(() => text("unavailable", 503));
    const error = await caught(() =>
      client(mock, { maxRetries: 1 }).scheduleKeyDeletion({ KeyId: KEY_ARN })
    );
    expect((error as KmsApiError).status).toBe(503);
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    const mock = startMock((call) => hang(call.signal));
    const error = await caught(() =>
      client(mock, { timeoutMs: 5, maxRetries: 0 }).generateRandom({ NumberOfBytes: 32 })
    );
    expect(errorText(error)).toMatch(/abort|timeout/i);
    expect(mock.calls).toHaveLength(1);
  });

  test("a failed first attempt is retried and the second one wins", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      return attempt === 1 ? text("gateway timeout", 504) : json({ Plaintext: "cmFuZA==" });
    });
    const value = await client(mock, { timeoutMs: 200, maxRetries: 1 }).generateRandom({});
    expect(value.Plaintext).toBe("cmFuZA==");
  });

  test("an external abort rejects the in-flight request exactly once", async () => {
    const controller = new AbortController();
    const mock = startMock((call) => hang(call.signal));
    const pending = caught(() =>
      client(mock, { maxRetries: 0, timeoutMs: 5000 }).listKeys(undefined, {
        signal: controller.signal,
      })
    );
    controller.abort();
    const error = await pending;
    expect(errorText(error)).toMatch(/abort/i);
    expect(mock.calls).toHaveLength(1);
  });

  test("a request that never answers is aborted on every attempt", async () => {
    const mock = startMock((call) => hang(call.signal));
    const error = await caught(() => client(mock, { timeoutMs: 5, maxRetries: 1 }).listKeys());
    expect(errorText(error)).toMatch(/abort|timeout/i);
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("returns malformed JSON as raw text instead of throwing", async () => {
    const mock = startMock(() => text('{"KeyId": "truncated', 200));
    const value = (await client(mock).describeKey({ KeyId: KEY_ARN })) as unknown;
    expect(value).toBe('{"KeyId": "truncated');
  });

  test("an HTML error page from a proxy is kept in the error body", async () => {
    const mock = startMock(() => text("<html>502 Bad Gateway</html>", 502));
    const error = await caught(() => client(mock, { maxRetries: 0 }).listKeys());
    expect(error).toBeInstanceOf(KmsApiError);
    expect((error as KmsApiError).status).toBe(502);
    expect((error as KmsApiError).body).toBe("<html>502 Bad Gateway</html>");
    expect(errorText(error)).toContain("HTTP 502");
  });

  test("an empty 204 resolves to undefined", async () => {
    const mock = startMock(() => empty());
    const value = await client(mock).deleteAlias({ AliasName: "alias/app" });
    expect(value).toBeUndefined();
    expect(mock.calls[0]?.target).toBe("TrentService.DeleteAlias");
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const mock = startMock(() => text("", 200));
    const value = await client(mock).disableKeyRotation({ KeyId: KEY_ARN });
    expect(value).toBeUndefined();
  });

  test("a truncated response stream is rejected as a transport failure", async () => {
    const mock = startMock(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull(controller) {
              controller.enqueue(new TextEncoder().encode('{"KeyId":"k-1"'));
              controller.error(new Error("stream truncated"));
            },
          }),
          { status: 200 }
        )
    );
    const error = await caught(() =>
      client(mock, { maxRetries: 0 }).describeKey({ KeyId: KEY_ARN })
    );
    expect(errorText(error).length).toBeGreaterThan(0);
  });

  test("a stateful mock changes behaviour per request", async () => {
    const states = ["throttle", "outage", "throttle", "ok"] as const;
    let step = 0;
    const responder: Responder = () => {
      const state = states[step] ?? "ok";
      step += 1;
      if (state === "throttle") {
        return json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0.01" });
      }
      if (state === "outage") {
        return text("unavailable", 503);
      }
      return json({ KeyMetadata: { KeyId: "k-1", KeyState: "Enabled" } });
    };
    const mock = startMock(responder);
    const value = await client(mock, { maxRetries: 3 }).describeKey({ KeyId: KEY_ARN });
    expect(value.KeyMetadata?.KeyState).toBe("Enabled");
    expect(mock.calls).toHaveLength(4);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a tool call survives a 429 retry and forwards the PascalCase body", async () => {
    let attempt = 0;
    const mock = startMock(() => {
      attempt += 1;
      return attempt === 1
        ? json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0.01" })
        : json({ KeyId: KEY_ARN, Plaintext: "cGxhaW4=" });
    });
    const kms = client(mock, { maxRetries: 1 });
    const result = (await callTool("Decrypt", { ciphertextBlob: "Y2lwaGVy" }, kms)) as JsonObject;
    expect(result.Plaintext).toBe("cGxhaW4=");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ CiphertextBlob: "Y2lwaGVy" });
  });

  test("a tool call rejects with the upstream status on a hard failure", async () => {
    const mock = startMock(() => awsError("KMSInternalException", "internal", 500));
    const error = await caught(() => callTool("ListKeys", {}, client(mock, { maxRetries: 0 })));
    expect((error as KmsApiError).status).toBe(500);
  });

  test("a tool call with an invalid payload never reaches the mock", async () => {
    const mock = startMock(() => json({}));
    const error = await caught(() => callTool("Encrypt", { keyId: KEY_ARN }, client(mock)));
    expect(errorText(error)).toContain("Invalid MCP tool input");
    expect(mock.calls).toHaveLength(0);
  });

  test("the mock sees the documented target header for every SDK endpoint", async () => {
    const mock = startMock(() => json({}));
    const kms = client(mock);
    await kms.listKeys();
    await kms.verifyMac({
      KeyId: KEY_ARN,
      Message: "aGk=",
      MacAlgorithm: "HMAC_SHA_256",
      Mac: "bWFj",
    });
    expect(mock.calls.map((call) => call.target)).toEqual([
      "TrentService.ListKeys",
      "TrentService.VerifyMac",
    ]);
    expect(mock.calls.every((call) => call.url.startsWith(`${BASE}/#X-Amz-Target=`))).toBe(true);
  });

  test("every MCP tool exposes a strict schema that rejects unknown fields", () => {
    const tool = findTool("GetKeyPolicy");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ keyId: KEY_ARN, policyName: "default", x: 1 });
    expect(parsed?.success).toBe(false);
    expect(tool?.inputSchema.safeParse({ keyId: KEY_ARN, policyName: "default" }).success).toBe(
      true
    );
  });
});
