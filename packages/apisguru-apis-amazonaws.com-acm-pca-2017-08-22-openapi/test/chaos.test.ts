/**
 * Stateful chaos mock suite: rate limits, transient outages, aborts, malformed
 * payloads and empty responses, driven through a real local HTTP server whose
 * behaviour changes per request.
 */
import { afterEach, describe, expect, test } from "bun:test";
import {
  AcmPcaApiError,
  AcmPcaClient,
  isRetryableStatus,
  retryDelayMs,
} from "../src/client";
import { jsonResponse, startMock, stopAllMocks, textResponse } from "./helpers";

const CA_ARN =
  "arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012";

afterEach(() => {
  stopAllMocks();
});

function clientFor(baseUrl: string, extra: Partial<ConstructorParameters<typeof AcmPcaClient>[0]> = {}): AcmPcaClient {
  return new AcmPcaClient({ baseUrl, maxRetries: 2, retryBaseDelayMs: 1, ...extra });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After and succeeds on the retry", async () => {
    const mock = startMock([
      (_req, index) =>
        index === 0
          ? jsonResponse({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
          : jsonResponse({ Tags: [{ Key: "env", Value: "chaos" }] }),
    ]);
    const res = await clientFor(mock.baseUrl).listTags({ CertificateAuthorityArn: CA_ARN });

    expect(res.Tags?.[0]?.Value).toBe("chaos");
    expect(mock.requests).toHaveLength(2);
  });

  test("repeated 429s exhaust the retry budget and surface the last status", async () => {
    const mock = startMock([() => jsonResponse({ __type: "ThrottlingException" }, 429)]);
    let caught: unknown;
    try {
      await clientFor(mock.baseUrl, { maxRetries: 1 }).getPolicy({ ResourceArn: CA_ARN });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AcmPcaApiError);
    expect((caught as AcmPcaApiError).status).toBe(429);
    expect(mock.requests).toHaveLength(2);
  });

  test("a huge Retry-After is clamped by the delay cap", () => {
    expect(retryDelayMs(0, "3600", { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 50 })).toBe(50);
    expect(retryDelayMs(0, "not-a-number", { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 50 })).toBe(5);
    expect(retryDelayMs(3, null, { maxRetries: 9, baseDelayMs: 5, maxDelayMs: 20 })).toBe(20);
  });
});

describe("chaos: transient gateway outages", () => {
  test("retries 502 then 503 then 504 before succeeding", async () => {
    const mock = startMock([
      () => textResponse("bad gateway", 502),
      () => textResponse("service unavailable", 503),
      () => textResponse("gateway timeout", 504),
      () => jsonResponse({ CertificateArn: CA_ARN }),
    ]);
    const res = await clientFor(mock.baseUrl, { maxRetries: 3 }).getCertificate({
      CertificateAuthorityArn: CA_ARN,
      CertificateArn: CA_ARN,
    });

    expect(res.CertificateArn).toBe(CA_ARN);
    expect(mock.requests).toHaveLength(4);
  });

  test("a persistent 503 stops after maxRetries and keeps the body", async () => {
    const mock = startMock([() => jsonResponse({ __type: "ServiceUnavailable" }, 503)]);
    let caught: unknown;
    try {
      await clientFor(mock.baseUrl, { maxRetries: 2 }).restoreCertificateAuthority({
        CertificateAuthorityArn: CA_ARN,
      });
    } catch (error) {
      caught = error;
    }

    expect((caught as AcmPcaApiError).status).toBe(503);
    expect(mock.requests).toHaveLength(3);
  });

  test("every gateway status is classified as retryable, 400 is not", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
    for (const status of [400, 401, 403, 404, 409]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });

  test("a 429 recovers mid-flight while a 400 fails immediately", async () => {
    const mock = startMock([
      () => jsonResponse({}, 429),
      () => jsonResponse({ __type: "InvalidArgsException" }, 400),
      () => jsonResponse({ Policy: "{}" }),
    ]);
    let caught: unknown;
    try {
      await clientFor(mock.baseUrl).putPolicy({ ResourceArn: CA_ARN, Policy: "{}" });
    } catch (error) {
      caught = error;
    }

    expect((caught as AcmPcaApiError).status).toBe(400);
    expect(mock.requests).toHaveLength(2);
  });
});
