import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { HardenedClient } from "../src/hardened";
import { redactSecrets } from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg-redteam";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function hardened(
  fetch: FetchLike,
  extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}
): HardenedClient {
  return new HardenedClient({
    fetch,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: GROUP,
    baseDelayMs: 1,
    ...extra,
  });
}

describe("redteam: token leakage and refresh races", () => {
  test("bearer tokens never appear in error messages", async () => {
    const token = "super-secret-bearer-token";
    const { fetch } = recordFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = hardened(fetch, { bearerToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(redactSecrets(`Authorization: Bearer ${token}`)).toBe("Authorization: Bearer [REDACTED]");
    }
  });

  test("concurrent 401s share exactly one refresh and never leak the new token", async () => {
    let providerCalls = 0;
    let valid = false;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      valid = true;
      return "refreshed-token";
    };
    const { fetch, calls } = recordFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (!valid || auth !== "Bearer refreshed-token") {
        return json({ error: { code: "ExpiredToken" } }, 401);
      }
      return json({ value: [] });
    });
    const client = hardened(fetch, { bearerToken: "stale-token", tokenProvider });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.operationsList()));
    expect(results).toHaveLength(8);
    expect(providerCalls).toBe(1);
    expect(client.refreshCount).toBe(1);
    for (const call of calls) {
      expect(call.url.search).not.toContain("refreshed-token");
    }
  });

  test("a rejected refresh never leaks the token through the surfaced error", async () => {
    let providerCalls = 0;
    const tokenProvider = async (): Promise<string> => {
      providerCalls += 1;
      throw new Error("refresh rejected for Bearer leaked-token");
    };
    const { fetch } = recordFetch(() => json({ error: { code: "ExpiredToken" } }, 401));
    const client = hardened(fetch, { bearerToken: "leaked-token", tokenProvider, maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("leaked-token");
      expect(error.message.startsWith("HTTP 401")).toBe(true);
    }
    expect(providerCalls).toBeGreaterThanOrEqual(1);
    expect(client.refreshCount).toBe(providerCalls);
    expect(redactSecrets("refresh rejected for Bearer leaked-token")).toBe(
      "refresh rejected for Bearer [REDACTED]"
    );
  });
});
