import { describe, expect, test } from "bun:test";
import { SingleFlight, redactSecrets } from "../src/security";
import { sleep } from "./mock-server";

describe("chaos: OAuth refresh races", () => {
  test("ten concurrent callers share one token mint", async () => {
    const single = new SingleFlight<string>();
    let mints = 0;
    const refresh = async (): Promise<string> => {
      mints += 1;
      await sleep(5);
      return `token-${mints}`;
    };

    const tokens = await Promise.all(Array.from({ length: 10 }, () => single.run(refresh)));

    expect(mints).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a later caller after settle starts a fresh mint", async () => {
    const single = new SingleFlight<number>();
    let mints = 0;
    const refresh = async (): Promise<number> => {
      mints += 1;
      await sleep(1);
      return mints;
    };

    expect(await single.run(refresh)).toBe(1);
    expect(await single.run(refresh)).toBe(2);
  });

  test("a rejected refresh is shared and then cleared for the next attempt", async () => {
    const single = new SingleFlight<string>();
    let attempts = 0;
    const flaky = async (): Promise<string> => {
      attempts += 1;
      await sleep(1);
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    };

    const errors = await Promise.allSettled([single.run(flaky), single.run(flaky)]);

    expect(errors[0]?.status).toBe("rejected");
    expect(errors[1]?.status).toBe("rejected");
    expect(attempts).toBe(1);
    expect(await single.run(flaky)).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a caller joining mid-refresh never receives the stale token", async () => {
    const single = new SingleFlight<string>();
    let current = "stale";
    const refresh = async (): Promise<string> => {
      await sleep(3);
      current = "fresh";
      return current;
    };

    const first = single.run(refresh);
    const second = single.run(async () => `${current}-from-second`);
    const seen = [await first, await second];

    expect(seen.filter((token) => token.startsWith("stale"))).toHaveLength(0);
    expect(seen).toEqual(["fresh", "fresh"]);
  });

  test("redacts bearer, session, signed-URL and AWS token credentials", () => {
    const samples = [
      "Authorization: Bearer abc123",
      "x-amz-security-token: tok-1",
      "https://example.test/obj?Signature=deadbeef&x=1",
      "Cookie: session=abc",
      "AWS4-HMAC-SHA256 Credential=AKIA/20240101",
    ];
    for (const sample of samples) {
      const redacted = redactSecrets(sample);
      expect(redacted).not.toBe(sample);
      expect(redacted).toContain("[redacted]");
    }
  });
});
