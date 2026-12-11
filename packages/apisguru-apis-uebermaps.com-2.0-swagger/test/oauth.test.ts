import { describe, expect, test } from "bun:test";
import { UebermapsClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { jsonResponse, withServer } from "./support/chaos";

/** Delayed token provider that counts how many refreshes were started. */
function countingProvider(delayMs: number): {
  provider: () => Promise<string>;
  calls: () => number;
} {
  let calls = 0;
  return {
    calls: () => calls,
    provider: async (): Promise<string> => {
      calls += 1;
      const issued = calls;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return `tok-${issued}`;
    },
  };
}

describe("oauth refresh race: single flight", () => {
  test("many concurrent SDK calls share exactly one refresh", async () => {
    const counter = countingProvider(10);
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({
        baseUrl,
        tokenProvider: counter.provider,
        maxRetries: 0,
      });
      await Promise.all(
        Array.from({ length: 8 }, (_value, index) => client.getMap(index + 1))
      );
      expect(counter.calls()).toBe(1);
      expect(calls).toHaveLength(8);
      for (const recorded of calls) {
        expect(recorded.headers.get("Authorization")).toBe("Token token=tok-1");
      }
    });
  });

  test("concurrent MCP tool calls share one refresh as well", async () => {
    const counter = countingProvider(10);
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const server = createMcpServer(
        new UebermapsClient({ baseUrl, tokenProvider: counter.provider, maxRetries: 0 })
      );
      const results = await Promise.all([
        server.callTool("get_map", { id: 1 }),
        server.callTool("get_user", { id: 2 }),
        server.callTool("list_my_maps", {}),
      ]);
      expect(results.every((result) => result.isError === undefined)).toBe(true);
      expect(counter.calls()).toBe(1);
      expect(calls).toHaveLength(3);
    });
  });

  test("a second wave refreshes again once the first flight settled", async () => {
    const counter = countingProvider(5);
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({
        baseUrl,
        tokenProvider: counter.provider,
        maxRetries: 0,
      });
      await Promise.all([client.getMap(1), client.getMap(2)]);
      expect(counter.calls()).toBe(1);
      await Promise.all([client.getMap(3), client.getMap(4)]);
      expect(counter.calls()).toBe(2);
      expect(calls[3]?.headers.get("Authorization")).toBe("Token token=tok-2");
    });
  });

  test("a failed refresh is shared, then cleared for the next attempt", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "tok-ok";
    };
    await withServer(() => jsonResponse({ id: 7 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, tokenProvider: provider, maxRetries: 0 });
      const raced = await Promise.allSettled([client.getMap(1), client.getMap(2)]);
      expect(raced.every((entry) => entry.status === "rejected")).toBe(true);
      expect(attempts).toBe(1);
      expect(calls).toHaveLength(0);
      await expect(client.getMap(3)).resolves.toEqual({ id: 7 });
      expect(attempts).toBe(2);
      expect(calls[0]?.headers.get("Authorization")).toBe("Token token=tok-ok");
    });
  });

  test("a static auth token is sent without invoking the provider", async () => {
    const counter = countingProvider(1);
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, authToken: "static", maxRetries: 0 });
      await client.getMap(1);
      expect(counter.calls()).toBe(0);
      expect(calls[0]?.headers.get("Authorization")).toBe("Token token=static");
    });
  });

  test("an empty provider token leaves the Authorization header unset", async () => {
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, tokenProvider: () => "", maxRetries: 0 });
      await client.getMap(1);
      expect(calls[0]?.headers.get("Authorization")).toBeNull();
    });
  });
});

describe("oauth refresh race: retries re-resolve the token", () => {
  test("a retried request after a 401-style 429 uses the refreshed token", async () => {
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      return `tok-${issued}`;
    };
    await withServer(
      (_req, call) =>
        call === 1
          ? jsonResponse({}, 429, { "Retry-After": "0" })
          : jsonResponse({ id: 1 }),
      async ({ baseUrl, calls }) => {
        const client = new UebermapsClient({
          baseUrl,
          tokenProvider: provider,
          baseDelayMs: 1,
          maxRetries: 1,
        });
        await expect(client.getMap(1)).resolves.toEqual({ id: 1 });
        expect(calls).toHaveLength(2);
        expect(calls[0]?.headers.get("Authorization")).toBe("Token token=tok-1");
        expect(calls[1]?.headers.get("Authorization")).toBe("Token token=tok-2");
      }
    );
  });

  test("a token rotated mid-session is picked up by the next request", async () => {
    let token = "tok-a";
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({
        baseUrl,
        tokenProvider: async (): Promise<string> => token,
        maxRetries: 0,
      });
      await client.getMap(1);
      token = "tok-b";
      await client.getMap(2);
      expect(calls[0]?.headers.get("Authorization")).toBe("Token token=tok-a");
      expect(calls[1]?.headers.get("Authorization")).toBe("Token token=tok-b");
    });
  });

  test("a CRLF-bearing provider token is rejected instead of being sent", async () => {
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({
        baseUrl,
        tokenProvider: () => "tok\r\nX-Injected: 1",
        maxRetries: 0,
      });
      await expect(client.getMap(1)).rejects.toThrow("Invalid CRLF sequence");
      expect(calls).toHaveLength(0);
    });
  });

  test("a concurrent refresh never leaks a stale token to a late caller", async () => {
    let generation = 0;
    const provider = async (): Promise<string> => {
      generation += 1;
      const issued = generation;
      await new Promise((resolve) => setTimeout(resolve, issued === 1 ? 15 : 1));
      return `gen-${issued}`;
    };
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, tokenProvider: provider, maxRetries: 0 });
      const first = Promise.all([client.getMap(1), client.getMap(2)]);
      await first;
      await Promise.all([client.getMap(3)]);
      expect(calls[0]?.headers.get("Authorization")).toBe("Token token=gen-1");
      expect(calls[1]?.headers.get("Authorization")).toBe("Token token=gen-1");
      expect(calls[2]?.headers.get("Authorization")).toBe("Token token=gen-2");
    });
  });
});
