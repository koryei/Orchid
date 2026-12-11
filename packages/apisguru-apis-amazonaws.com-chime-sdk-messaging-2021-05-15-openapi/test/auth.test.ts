import { describe, expect, test } from "bun:test";
import { AuthFetch, type TokenProvider } from "../src/auth";
import { jsonResponse, scripted, startMockServer, textResponse } from "./mock-server";

interface CountingProvider extends TokenProvider {
  readonly calls: number;
  readonly invalidated: string[];
}

function countingProvider(tokens: string[], delayMs = 5): CountingProvider {
  let calls = 0;
  const invalidated: string[] = [];
  return {
    get calls(): number {
      return calls;
    },
    invalidated,
    async getToken(): Promise<string> {
      const token = tokens[Math.min(calls, tokens.length - 1)] ?? "token";
      calls += 1;
      await Bun.sleep(delayMs);
      return token;
    },
    invalidate(token: string): void {
      invalidated.push(token);
    },
  };
}

describe("OAuth refresh races", () => {
  test("concurrent callers share a single token refresh", async () => {
    const provider = countingProvider(["t1"]);
    const auth = new AuthFetch(provider, {
      fetch: (async () => jsonResponse({ ok: true })) as unknown as typeof globalThis.fetch,
    });

    const tokens = await Promise.all(Array.from({ length: 8 }, () => auth.token()));

    expect(provider.calls).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["t1"]));
    expect(auth.cachedToken).toBe("t1");
  });

  test("concurrent requests send exactly one refresh worth of fetches", async () => {
    const server = startMockServer(scripted([jsonResponse({ ok: true })]));
    try {
      const provider = countingProvider(["t1"]);
      const auth = new AuthFetch(provider, { fetch: globalThis.fetch });
      await Promise.all(
        Array.from({ length: 5 }, (_, i) => auth.fetch(`${server.url}/channels/${i}`))
      );
      expect(provider.calls).toBe(1);
      expect(server.requests).toHaveLength(5);
      for (const request of server.requests) {
        expect(request.authorization).toBe("Bearer t1");
      }
    } finally {
      server.stop();
    }
  });

  test("a 401 invalidates the token and replays the request once", async () => {
    const server = startMockServer((request) =>
      request.authorization === "Bearer fresh" ? jsonResponse({ ok: true }) : textResponse("expired", 401)
    );
    try {
      const provider = countingProvider(["stale", "fresh"]);
      const auth = new AuthFetch(provider, { fetch: globalThis.fetch });

      const res = await auth.fetch(`${server.url}/channels`);

      expect(res.status).toBe(200);
      expect(provider.invalidated).toEqual(["stale"]);
      expect(provider.calls).toBe(2);
      expect(server.requests).toHaveLength(2);
      expect(server.requests[1]?.authorization).toBe("Bearer fresh");
    } finally {
      server.stop();
    }
  });

  test("concurrent 401s trigger only one refresh", async () => {
    const server = startMockServer((request) =>
      request.authorization === "Bearer fresh" ? jsonResponse({ ok: true }) : textResponse("expired", 401)
    );
    try {
      const provider = countingProvider(["stale", "fresh"], 10);
      const auth = new AuthFetch(provider, { fetch: globalThis.fetch });

      const responses = await Promise.all(
        Array.from({ length: 4 }, (_, i) => auth.fetch(`${server.url}/channels/${i}`))
      );

      expect(responses.every((r) => r.status === 200)).toBe(true);
      expect(provider.calls).toBe(2);
      expect(provider.invalidated).toEqual(["stale"]);
    } finally {
      server.stop();
    }
  });

  test("a late 401 for an already replaced token does not drop the new token", async () => {
    const provider = countingProvider(["t1", "t2"]);
    const auth = new AuthFetch(provider, {
      fetch: (async () => jsonResponse({ ok: true })) as unknown as typeof globalThis.fetch,
    });

    await auth.token();
    auth.invalidate("t1");
    expect(auth.cachedToken).toBeNull();
    await auth.token();
    expect(auth.cachedToken).toBe("t2");

    auth.invalidate("t1");

    expect(auth.cachedToken).toBe("t2");
    expect(provider.invalidated).toEqual(["t1"]);
  });

  test("does not replay a request whose body is a stream", async () => {
    const server = startMockServer(scripted([textResponse("expired", 401)]));
    try {
      const provider = countingProvider(["stale", "fresh"]);
      const auth = new AuthFetch(provider, { fetch: globalThis.fetch });
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("payload"));
          controller.close();
        },
      });

      const res = await auth.fetch(`${server.url}/channels`, { method: "POST", body: stream });

      expect(res.status).toBe(401);
      expect(server.requests).toHaveLength(1);
    } finally {
      server.stop();
    }
  });

  test("a failed refresh clears the in-flight promise so the next call retries", async () => {
    let attempts = 0;
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    };
    const auth = new AuthFetch(provider, {
      fetch: (async () => jsonResponse({ ok: true })) as unknown as typeof globalThis.fetch,
    });

    await expect(auth.token()).rejects.toThrow(/refresh failed/);
    expect(await auth.token()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("uses a custom header and scheme when configured", async () => {
    const server = startMockServer(scripted([jsonResponse({ ok: true })]));
    try {
      const provider = countingProvider(["abc"]);
      const auth = new AuthFetch(provider, {
        fetch: globalThis.fetch,
        header: "x-amz-chime-bearer",
        scheme: "Chime",
      });
      await auth.fetch(`${server.url}/channels`);
      expect(server.requests[0]?.bearer).toBe("Chime abc");
    } finally {
      server.stop();
    }
  });

  test("keeps caller headers while injecting the token", async () => {
    const server = startMockServer(scripted([jsonResponse({ ok: true })]));
    try {
      const provider = countingProvider(["abc"]);
      const auth = new AuthFetch(provider, { fetch: globalThis.fetch });
      await auth.fetch(`${server.url}/channels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const request = server.requests[0];
      expect(request?.contentType).toBe("application/json");
      expect(request?.authorization).toBe("Bearer abc");
      expect(request?.method).toBe("POST");
    } finally {
      server.stop();
    }
  });

  test("passes a non-401 error response straight through", async () => {
    const server = startMockServer(scripted([textResponse("unavailable", 503)]));
    try {
      const provider = countingProvider(["t1"]);
      const auth = new AuthFetch(provider, { fetch: globalThis.fetch });
      const res = await auth.fetch(`${server.url}/channels`);
      expect(res.status).toBe(503);
      expect(provider.calls).toBe(1);
      expect(server.requests).toHaveLength(1);
    } finally {
      server.stop();
    }
  });
});
