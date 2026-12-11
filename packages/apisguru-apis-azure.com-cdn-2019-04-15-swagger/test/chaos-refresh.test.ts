import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { singleFlightToken } from "../src/refresh";
import { PROFILE_PAYLOAD } from "./chaos-head";
import { PROFILE_PARAMS } from "./fixtures";
import { jsonReply, scriptedFetch, wait } from "./chaos-server";

describe("chaos: single-flight OAuth refresh", () => {
  test("collapses concurrent refreshes into one provider call", async () => {
    let calls = 0;
    const token = singleFlightToken(async () => {
      calls += 1;
      await wait(5);
      return `token-${calls}`;
    });
    const resolved = await Promise.all([token.getToken(), token.getToken(), token.getToken(), token.getToken()]);
    expect(calls).toBe(1);
    expect(new Set(resolved).size).toBe(1);
    expect(token.refreshCount()).toBe(1);
  });

  test("starts a fresh refresh after the previous one settles", async () => {
    let calls = 0;
    const token = singleFlightToken(() => {
      calls += 1;
      return `token-${calls}`;
    });
    expect(await token.getToken()).toBe("token-1");
    expect(await token.getToken()).toBe("token-2");
    expect(token.refreshCount()).toBe(2);
  });

  test("a failed refresh never poisons the next attempt", async () => {
    let calls = 0;
    const token = singleFlightToken(() => {
      calls += 1;
      if (calls === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });
    await expect(token.getToken()).rejects.toThrow("refresh failed");
    await expect(token.getToken()).resolves.toBe("token-ok");
  });

  test("a rejected flight is shared by every concurrent caller", async () => {
    let calls = 0;
    const token = singleFlightToken(async () => {
      calls += 1;
      await wait(5);
      throw new Error("refresh rejected");
    });
    const results = await Promise.allSettled([token.getToken(), token.getToken(), token.getToken()]);
    expect(calls).toBe(1);
    expect(results.every((result) => result.status === "rejected")).toBe(true);
  });

  test("invalidate forces the next caller to refresh", async () => {
    let calls = 0;
    const token = singleFlightToken(() => {
      calls += 1;
      return `token-${calls}`;
    });
    await token.getToken();
    token.invalidate();
    expect(await token.getToken()).toBe("token-2");
  });

  test("concurrent SDK requests share exactly one refresh", async () => {
    let refreshes = 0;
    const token = singleFlightToken(async () => {
      refreshes += 1;
      await wait(5);
      return `shared-token-${refreshes}`;
    });
    const { fetch, calls } = scriptedFetch([jsonReply(PROFILE_PAYLOAD)]);
    const client = new OrchidClient({ fetch, accessToken: () => token.getToken() });
    await Promise.all([
      client.profilesGet(PROFILE_PARAMS),
      client.profilesGet(PROFILE_PARAMS),
      client.profilesGet(PROFILE_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    const auth = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(auth.size).toBe(1);
    expect(auth.has("Bearer shared-token-1")).toBe(true);
  });

  test("a rejected refresh is reported without leaking the token", async () => {
    const secret = "leaky-token-abcdefghijklmnop";
    const token = singleFlightToken(() => {
      throw new Error(`refresh rejected ${secret}`);
    });
    const { fetch, calls } = scriptedFetch([jsonReply(PROFILE_PAYLOAD)]);
    const client = new OrchidClient({ fetch, accessToken: () => token.getToken(), maxRetries: 0 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
    }
    expect(calls).toHaveLength(0);
  });

  test("a rotated token is used by the retry attempt", async () => {
    let refreshes = 0;
    const token = singleFlightToken(() => {
      refreshes += 1;
      return `rotating-${refreshes}`;
    });
    const { fetch, calls } = scriptedFetch([jsonReply({}, 503), jsonReply(PROFILE_PAYLOAD)]);
    const client = new OrchidClient({ fetch, accessToken: () => token.getToken(), baseDelayMs: 1, maxRetries: 1 });
    await client.profilesGet(PROFILE_PARAMS);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).not.toBe(calls[0]?.headers.get("Authorization"));
  });
});
