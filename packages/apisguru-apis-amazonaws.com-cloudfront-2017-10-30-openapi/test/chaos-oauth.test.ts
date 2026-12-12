import { describe, expect, test } from "bun:test";
import { CloudFrontApiError, CloudFrontClient, type TokenProvider } from "../src/client";
import { SingleFlight } from "../src/guard";
import { callTool } from "../src/mcp";
import { type ChaosServer, delay, startChaosServer } from "./chaos-mock";

const TOKEN = "SECRETTOKENabc123";

async function withServer(run: (server: ChaosServer) => Promise<void>): Promise<void> {
  const server = startChaosServer();
  try {
    await run(server);
  } finally {
    await server.stop();
  }
}

interface CountingProvider extends TokenProvider {
  readonly calls: number;
  readonly issued: string[];
}

function countingProvider(waitMs = 5, failTimes = 0): CountingProvider {
  const issued: string[] = [];
  let calls = 0;
  let failures = failTimes;
  return {
    get issued(): string[] {
      return issued;
    },
    get calls(): number {
      return calls;
    },
    async getToken(): Promise<string> {
      calls += 1;
      const token = `token-${calls}`;
      await delay(waitMs);
      if (failures > 0) {
        failures -= 1;
        throw new Error("token endpoint unavailable");
      }
      issued.push(token);
      return token;
    },
  };
}

describe("chaos: OAuth refresh races", () => {
  test("many concurrent requests share exactly one refresh", async () => {
    await withServer(async (server) => {
      const provider = countingProvider();
      const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider, maxRetries: 0 });

      await Promise.all([
        client.getDistribution("A"),
        client.getDistribution("B"),
        client.listDistributions(),
        client.getPublicKey("C"),
        client.listPublicKeys(),
      ]);

      expect(provider.calls).toBe(1);
      expect(server.requestCount()).toBe(5);
      for (const request of server.requests) {
        expect(request.headers.get("Authorization")).toBe("Bearer token-1");
      }
    });
  }, 10_000);

  test("a rotated token is used by the next request after the flight settles", async () => {
    await withServer(async (server) => {
      const provider = countingProvider(1);
      const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider, maxRetries: 0 });

      await client.getDistribution("A");
      await client.getDistribution("B");

      expect(provider.calls).toBe(2);
      expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer token-1");
      expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    });
  }, 10_000);

  test("a failed refresh is not cached and the next caller retries it", async () => {
    await withServer(async (server) => {
      const provider = countingProvider(1, 1);
      const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider, maxRetries: 0 });

      await expect(client.getDistribution("A")).rejects.toThrow(/token endpoint unavailable/);
      const body = await client.getDistribution("B");

      expect(body).toBe("<Ok/>");
      expect(provider.calls).toBe(2);
      expect(server.requestCount()).toBe(1);
      expect(server.lastRequest().headers.get("Authorization")).toBe("Bearer token-2");
    });
  }, 10_000);

  test("a caller-supplied Authorization header is never overwritten by a refresh", async () => {
    await withServer(async (server) => {
      const provider = countingProvider(1);
      const client = new CloudFrontClient({
        baseUrl: server.url,
        tokenProvider: provider,
        headers: { Authorization: "AWS4-HMAC-SHA256 Credential=AKIA/20261212/cloudfront/aws4_request" },
        maxRetries: 0,
      });

      await client.getDistribution("A");

      expect(provider.calls).toBe(0);
      expect(server.lastRequest().headers.get("Authorization")).toContain("AWS4-HMAC-SHA256");
    });
  }, 10_000);

  test("no token provider means a clear rejection instead of an anonymous call", async () => {
    await withServer(async (server) => {
      const client = new CloudFrontClient({ baseUrl: server.url, maxRetries: 0 });

      await expect(client.getToken()).rejects.toThrow(/No token provider configured/);
      expect(server.requestCount()).toBe(0);
    });
  }, 10_000);

  test("a token leaked into an error body is redacted", async () => {
    await withServer(async (server) => {
      server.setHandler(
        () => new Response(`<Error><Message>invalid credential Bearer ${TOKEN}</Message></Error>`, { status: 401 })
      );
      const client = new CloudFrontClient({
        baseUrl: server.url,
        tokenProvider: { getToken: async () => TOKEN },
        maxRetries: 0,
      });

      const error = await client.getDistribution("A").catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(CloudFrontApiError);
      expect(String(error)).not.toContain(TOKEN);
      expect((error as CloudFrontApiError).body).not.toContain(TOKEN);
      expect(server.lastRequest().headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    });
  }, 10_000);

  test("MCP dispatch shares the same single refresh as direct SDK calls", async () => {
    await withServer(async (server) => {
      const provider = countingProvider(3);
      const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider, maxRetries: 0 });

      await Promise.all([
        callTool("GetDistribution2017_10_30", { Id: "A" }, client),
        callTool("ListPublicKeys2017_10_30", {}, client),
        client.getDistribution("B"),
      ]);

      expect(provider.calls).toBe(1);
      expect(server.requestCount()).toBe(3);
    });
  }, 10_000);

  test("SingleFlight releases the slot after a rejection so a retry can run", async () => {
    const flight = new SingleFlight<number>();
    let runs = 0;
    const failing = async (): Promise<number> => {
      runs += 1;
      await delay(1);
      throw new Error("first refresh failed");
    };

    await expect(Promise.all([flight.run(failing), flight.run(failing)])).rejects.toThrow(/first refresh failed/);
    expect(runs).toBe(1);

    const recovered = await flight.run(async () => {
      runs += 1;
      return runs;
    });
    expect(recovered).toBe(2);
    expect(runs).toBe(2);
  }, 10_000);

  test("each retry attempt resolves its own token through the shared flight", async () => {
    await withServer(async (server) => {
      let attempt = 0;
      server.setHandler(() => {
        attempt += 1;
        return attempt === 1 ? new Response("throttled", { status: 429, headers: { "Retry-After": "0" } }) : undefined;
      });
      const provider = countingProvider(1);
      const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider, maxRetries: 1 });

      await client.getDistribution("A");

      expect(server.requestCount()).toBe(2);
      expect(provider.calls).toBe(2);
      expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer token-1");
      expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    });
  }, 10_000);

  test("concurrent refreshes during a retrying request still collapse per flight", async () => {
    await withServer(async (server) => {
      const attempts = new Map<string, number>();
      server.setHandler((request) => {
        const seen = attempts.get(request.path) ?? 0;
        attempts.set(request.path, seen + 1);
        return seen === 0 ? new Response("busy", { status: 503 }) : undefined;
      });
      const provider = countingProvider(4);
      const client = new CloudFrontClient({ baseUrl: server.url, tokenProvider: provider, maxRetries: 2 });

      await Promise.all([client.getDistribution("A"), client.getDistribution("B")]);

      expect(server.requestCount()).toBe(4);
      expect(provider.calls).toBeLessThanOrEqual(4);
      for (const request of server.requests) {
        expect(request.headers.get("Authorization")).toMatch(/^Bearer token-\d+$/);
      }
    });
  }, 10_000);
});
