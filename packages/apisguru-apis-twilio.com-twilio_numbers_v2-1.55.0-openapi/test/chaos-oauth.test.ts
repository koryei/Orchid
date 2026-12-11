/**
 * OAuth refresh race chaos: concurrent callers must share exactly one
 * in-flight token mint (single-flight), failures must not poison the slot, and
 * a rotated token must never be replayed against the API.
 */
import { describe, expect, test } from "bun:test";
import { NumbersClient } from "../src/client";
import { refreshAuthorizationOnce } from "../src/mcp";
import { BUNDLE_SID, json, settle, withServer } from "./chaos-kit";

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("oauth: single-flight refresh", () => {
  test("ten concurrent callers trigger exactly one token mint", async () => {
    let minted = 0;
    const supplier = async (): Promise<string> => {
      minted += 1;
      await delay(5);
      return `Bearer token-${minted}`;
    };
    const results = await Promise.all(Array.from({ length: 10 }, () => refreshAuthorizationOnce(supplier)));
    expect(minted).toBe(1);
    expect(new Set(results)).toEqual(new Set(["Bearer token-1"]));
  });

  test("a settled refresh frees the slot for the next mint", async () => {
    let minted = 0;
    const supplier = async (): Promise<string> => {
      minted += 1;
      return `Bearer token-${minted}`;
    };
    expect(await refreshAuthorizationOnce(supplier)).toBe("Bearer token-1");
    expect(await refreshAuthorizationOnce(supplier)).toBe("Bearer token-2");
    expect(minted).toBe(2);
  });

  test("a rejected refresh propagates to every waiter and clears the slot", async () => {
    let attempts = 0;
    const failing = async (): Promise<string> => {
      attempts += 1;
      await delay(2);
      throw new Error("refresh failed");
    };
    const outcomes = await Promise.all([settle(refreshAuthorizationOnce(failing)), settle(refreshAuthorizationOnce(failing))]);
    expect(outcomes.every((outcome) => !outcome.ok)).toBe(true);
    expect(attempts).toBe(1);
    const recovered = await refreshAuthorizationOnce(async () => "Bearer recovered");
    expect(recovered).toBe("Bearer recovered");
  });

  test("waiters that arrive mid-flight join the existing promise", async () => {
    let minted = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const supplier = async (): Promise<string> => {
      minted += 1;
      await gate;
      return "Bearer shared";
    };
    const first = refreshAuthorizationOnce(supplier);
    const second = refreshAuthorizationOnce(supplier);
    release();
    expect(await Promise.all([first, second])).toEqual(["Bearer shared", "Bearer shared"]);
    expect(minted).toBe(1);
  });
});

describe("oauth: SDK authorization refresh", () => {
  test("every request awaits the shared refresh instead of minting its own", async () => {
    await withServer(
      () => json(200, { sid: BUNDLE_SID }),
      async (server) => {
        let minted = 0;
        const client = new NumbersClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          getAuthorization: () => {
            minted += 1;
            const token = `Bearer token-${minted}`;
            return refreshAuthorizationOnce(async () => {
              await delay(3);
              return token;
            });
          },
        });
        await Promise.all([client.fetchBundle("BU1"), client.fetchBundle("BU2"), client.fetchBundle("BU3")]);
        const seen = new Set(server.hits.map((hit) => hit.authorization));
        expect(seen.size).toBe(1);
        expect([...seen][0]).toBe("Bearer token-1");
        expect(server.hits).toHaveLength(3);
      }
    );
  });

  test("a rotated token is used by the next request, never the stale one", async () => {
    await withServer(
      () => json(200, { sid: BUNDLE_SID }),
      async (server) => {
        const tokens = ["Bearer old", "Bearer new"];
        let index = 0;
        const client = new NumbersClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          getAuthorization: () => tokens[Math.min(index++, tokens.length - 1)],
        });
        await client.fetchBundle(BUNDLE_SID);
        await client.fetchBundle(BUNDLE_SID);
        expect(server.hits.map((hit) => hit.authorization)).toEqual(["Bearer old", "Bearer new"]);
      }
    );
  });

  test("a refresh that rejects fails the request without sending it", async () => {
    await withServer(
      () => json(200, { sid: BUNDLE_SID }),
      async (server) => {
        const client = new NumbersClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          getAuthorization: async () => {
            throw new Error("token endpoint down");
          },
        });
        const outcome = await settle(client.fetchBundle(BUNDLE_SID));
        expect(outcome.ok).toBe(false);
        expect(server.hits).toHaveLength(0);
      }
    );
  });

  test("a static authorization header wins over the dynamic supplier", async () => {
    await withServer(
      () => json(200, { sid: BUNDLE_SID }),
      async (server) => {
        const client = new NumbersClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          authorization: "Basic static",
          getAuthorization: () => "Bearer dynamic",
        });
        await client.fetchBundle(BUNDLE_SID);
        expect(server.hits[0]?.authorization).toBe("Basic static");
      }
    );
  });
});
