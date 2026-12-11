import { describe, expect, test } from "bun:test";
import {
  MAX_RETRY_AFTER_MS,
  describeHttpError,
  parseRetryAfterMs,
  redactSecrets,
  retryDelayMs,
} from "../src/client";

const targetArn =
  "arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/1234abcd56ab78cd901ef1234567890ab123";

describe("edge: Retry-After parsing", () => {
  test("numeric seconds are converted and capped", () => {
    expect(parseRetryAfterMs("0")).toBeNull();
    expect(parseRetryAfterMs("2")).toBe(2_000);
    expect(parseRetryAfterMs("3600")).toBe(MAX_RETRY_AFTER_MS);
    expect(parseRetryAfterMs(" 1 ")).toBe(1_000);
  });

  test("HTTP dates and garbage are ignored", () => {
    expect(parseRetryAfterMs("Wed, 21 Oct 2015 07:28:00 GMT")).toBeNull();
    expect(parseRetryAfterMs("soon")).toBeNull();
    expect(parseRetryAfterMs("-4")).toBeNull();
    expect(parseRetryAfterMs(null)).toBeNull();
  });

  test("the delay prefers Retry-After and falls back to linear backoff", () => {
    expect(retryDelayMs("1", 0, 50)).toBe(1_000);
    expect(retryDelayMs(null, 2, 50)).toBe(150);
    expect(retryDelayMs("garbage", 1, 10)).toBe(20);
  });
});

describe("edge: HTTP error messages", () => {
  test("structured AWS messages win over the fallback", () => {
    expect(describeHttpError({ message: "throttled" }, "HTTP 429")).toBe("throttled");
    expect(describeHttpError({ Message: "denied" }, "HTTP 403")).toBe("denied");
  });

  test("raw text bodies are appended to the fallback", () => {
    expect(describeHttpError("bad gateway", "HTTP 502 for POST Op")).toBe(
      "HTTP 502 for POST Op: bad gateway"
    );
    expect(describeHttpError("   ", "HTTP 500 for POST Op")).toBe("HTTP 500 for POST Op");
    expect(describeHttpError(undefined, "HTTP 500 for POST Op")).toBe("HTTP 500 for POST Op");
    expect(describeHttpError({ code: "X" }, "HTTP 400 for POST Op")).toBe("HTTP 400 for POST Op");
  });

  test("known header secrets are masked even without structure", () => {
    const secret = "plainSessionTokenValue";
    const message = describeHttpError(`failed with ${secret}`, "HTTP 403", [secret]);
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("redactSecrets keeps non-secret key/value pairs intact", () => {
    const text = redactSecrets('region: "us-east-1", token: "abc123"');
    expect(text).toContain("us-east-1");
    expect(text).not.toContain("abc123");
  });

  test("the ARN of a scalable target is not treated as a secret", () => {
    expect(redactSecrets(targetArn)).toBe(targetArn);
  });
});
