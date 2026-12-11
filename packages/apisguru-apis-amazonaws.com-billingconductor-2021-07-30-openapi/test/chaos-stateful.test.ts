import { describe, expect, test } from "bun:test";
import { BillingConductorApiError, BillingConductorClient } from "../src/client";
import { callTool } from "../src/mcp";
import {
  capture,
  deferred,
  jsonResponse,
  sequence,
  statusResponse,
  withChaos,
} from "./chaos-harness";

/** Client pointed at a chaos server with retries and timeouts tuned for tests. */
function chaosClient(
  baseUrl: string,
  options: { maxRetries?: number; timeoutMs?: number } = {}
): BillingConductorClient {
  return new BillingConductorClient({
    baseUrl,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 1_000,
  });
}

/** A 200 response whose body stream errors halfway through, like a cut connection. */
function truncatedStream(): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode('{"BillingGroups":[{"Name":"half"'));
      controller.error(new Error("connection reset mid body"));
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("chaos: rate limit jitter and header handling", () => {
  test("retries a 429 with a fractional Retry-After and honours the delay", async () => {
    await withChaos(
      sequence([statusResponse(429, { "Retry-After": "0.1" }), jsonResponse({ Arn: "arn-jitter" })]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const started = performance.now();
        const res = await client.deletePricingRule({ Arn: "abcdefghij" });
        expect(res.Arn).toBe("arn-jitter");
        expect(performance.now() - started).toBeGreaterThanOrEqual(70);
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("retries a 503 that carries a Retry-After header", async () => {
    await withChaos(
      sequence([statusResponse(503, { "Retry-After": "0" }), jsonResponse({ PricingPlans: [] })]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const res = await client.listPricingPlans();
        expect(res.PricingPlans).toEqual([]);
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("exposes the last error body after exhausting 429 retries", async () => {
    await withChaos(
      sequence([statusResponse(429, { "Retry-After": "0" }, '{"message":"slow down"}')]),
      async (server) => {
        const client = chaosClient(server.baseUrl, { maxRetries: 1 });
        const outcome = await capture(client.listAccountAssociations({}));
        expect(outcome).toBeInstanceOf(BillingConductorApiError);
        const error = outcome as BillingConductorApiError;
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ message: "slow down" });
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("keeps retrying when the 5xx body is empty", async () => {
    await withChaos(
      sequence([statusResponse(504), statusResponse(502), jsonResponse({ BillingGroups: [] })]),
      async (server) => {
        const client = chaosClient(server.baseUrl, { maxRetries: 2 });
        const res = await client.listBillingGroups();
        expect(res.BillingGroups).toEqual([]);
        expect(server.requests).toHaveLength(3);
      }
    );
  });
});

describe("chaos: truncated and hostile bodies", () => {
  test("retries after a truncated response stream and recovers", async () => {
    await withChaos(
      sequence([truncatedStream(), jsonResponse({ BillingGroups: [{ Name: "whole" }] })]),
      async (server) => {
        const client = chaosClient(server.baseUrl, { maxRetries: 1 });
        const res = await client.listBillingGroups();
        expect(res.BillingGroups?.[0]?.Name).toBe("whole");
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("surfaces a truncated stream as an error when retries are exhausted", async () => {
    await withChaos(sequence([truncatedStream()]), async (server) => {
      const client = chaosClient(server.baseUrl, { maxRetries: 0 });
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect(server.requests).toHaveLength(1);
    });
  });

  test("treats an empty 200 on a mutation as a successful no-op", async () => {
    await withChaos(sequence([statusResponse(200)]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const res = await client.deleteBillingGroup({ Arn: "123456789012" });
      expect(res).toBeUndefined();
      expect(server.requests[0]?.method).toBe("POST");
      expect(server.requests[0]?.path).toBe("/delete-billing-group");
    });
  });

  test("does not retry an empty 204", async () => {
    await withChaos(sequence([statusResponse(204)]), async (server) => {
      const client = chaosClient(server.baseUrl, { maxRetries: 3 });
      const res = await client.untagResource("arn:aws:bc::1:pricingplan/2", ["env", "team"]);
      expect(res).toBeUndefined();
      expect(server.requests).toHaveLength(1);
      expect(server.requests[0]?.query.tagKeys).toEqual(["env", "team"]);
    });
  });

  test("returns malformed JSON on a 200 as text without retrying", async () => {
    await withChaos(sequence([statusResponse(200, {}, "not json at all")]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const res: unknown = await client.listPricingRules();
      expect(res).toBe("not json at all");
      expect(server.requests).toHaveLength(1);
    });
  });
});

describe("chaos: stateful pagination and cursor drift", () => {
  test("follows NextToken across pages and forwards the cursor as a query parameter", async () => {
    const pages = [
      { BillingGroups: [{ Name: "a" }], NextToken: "cursor-1" },
      { BillingGroups: [{ Name: "b" }], NextToken: "cursor-2" },
      { BillingGroups: [{ Name: "c" }] },
    ];
    let cursor = 0;
    await withChaos(
      (request) => {
        const token = request.query.NextToken?.[0];
        if (token === undefined) {
          cursor = 0;
        } else {
          cursor = Number(token.replace("cursor-", ""));
        }
        const page = pages[cursor] ?? pages[pages.length - 1];
        return jsonResponse(page);
      },
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const names: string[] = [];
        let next: string | undefined;
        for (let i = 0; i < 3; i += 1) {
          const res = await client.listBillingGroups({}, { NextToken: next });
          for (const group of res.BillingGroups ?? []) {
            names.push(group.Name ?? "");
          }
          next = res.NextToken;
        }
        expect(names).toEqual(["a", "b", "c"]);
        expect(server.requests[1]?.query.NextToken).toEqual(["cursor-1"]);
        expect(server.requests[2]?.query.NextToken).toEqual(["cursor-2"]);
      }
    );
  });

  test("drops a stale cursor when the server answers 400 and surfaces the error", async () => {
    let call = 0;
    await withChaos(
      () => {
        call += 1;
        return call === 1
          ? jsonResponse({ BillingGroups: [], NextToken: "stale" })
          : jsonResponse({ message: "invalid NextToken" }, 400);
      },
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const first = await client.listBillingGroups();
        expect(first.NextToken).toBe("stale");
        const outcome = await capture(client.listBillingGroups({}, { NextToken: first.NextToken }));
        expect(outcome).toBeInstanceOf(BillingConductorApiError);
        expect((outcome as BillingConductorApiError).status).toBe(400);
        expect(server.requests).toHaveLength(2);
      }
    );
  });
});

describe("oauth: refresh races under 401 storms", () => {
  test("a burst of concurrent 401s triggers exactly one shared refresh", async () => {
    let providerCalls = 0;
    let unauthorizedBudget = 5;
    await withChaos(
      () => {
        if (unauthorizedBudget > 0) {
          unauthorizedBudget -= 1;
          return jsonResponse({ message: "expired" }, 401);
        }
        return jsonResponse({ BillingGroups: [] });
      },
      async (server) => {
        const client = new BillingConductorClient({
          baseUrl: server.baseUrl,
          maxRetries: 1,
          tokenProvider: () => {
            providerCalls += 1;
            return Promise.resolve(`token-${providerCalls}`);
          },
        });
        const results = await Promise.all(
          Array.from({ length: 5 }, () => client.listBillingGroups())
        );
        expect(results).toHaveLength(5);
        expect(providerCalls).toBe(2);
        expect(server.requests).toHaveLength(10);
        for (const request of server.requests.slice(5)) {
          expect(request.headers.authorization).toBe("token-2");
        }
      }
    );
  });

  test("a 401 arriving while a refresh is in flight reuses the pending token", async () => {
    const gate = deferred<string>();
    let providerCalls = 0;
    let unauthorized = 1;
    await withChaos(
      () => {
        if (unauthorized > 0) {
          unauthorized -= 1;
          return jsonResponse({ message: "expired" }, 401);
        }
        return jsonResponse({ BillingGroups: [] });
      },
      async (server) => {
        const client = new BillingConductorClient({
          baseUrl: server.baseUrl,
          maxRetries: 1,
          tokenProvider: () => {
            providerCalls += 1;
            if (providerCalls === 1) {
              return Promise.resolve("token-1");
            }
            return gate.promise;
          },
        });
        const first = client.listBillingGroups();
        await Bun.sleep(20);
        const second = client.listBillingGroups();
        await Bun.sleep(5);
        gate.resolve("token-2");
        await Promise.all([first, second]);
        expect(providerCalls).toBe(2);
        expect(server.requests).toHaveLength(3);
        expect(server.requests[2]?.headers.authorization).toBe("token-2");
      }
    );
  });

  test("a refresh that fails after a 401 leaves the client usable", async () => {
    let providerCalls = 0;
    await withChaos(sequence([jsonResponse({ message: "expired" }, 401), jsonResponse({})]), async (server) => {
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        maxRetries: 0,
        tokenProvider: () => {
          providerCalls += 1;
          return providerCalls === 1
            ? Promise.resolve("token-1")
            : Promise.reject(new Error("refresh boom"));
        },
      });
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect((outcome as Error).message).toContain("refresh boom");
      expect(server.requests).toHaveLength(1);
    });
  });

  test("MCP tool keeps the single-flight contract during a timeout retry", async () => {
    await withChaos(
      sequence(["hang", jsonResponse({ PricingPlans: [{ Name: "plan" }] })]),
      async (server) => {
        let providerCalls = 0;
        const client = new BillingConductorClient({
          baseUrl: server.baseUrl,
          maxRetries: 1,
          timeoutMs: 20,
          tokenProvider: () => {
            providerCalls += 1;
            return Promise.resolve("mcp-token");
          },
        });
        const res = (await callTool("ListPricingPlans", {}, client)) as {
          PricingPlans?: Array<{ Name?: string }>;
        };
        expect(res.PricingPlans?.[0]?.Name).toBe("plan");
        expect(providerCalls).toBe(1);
        expect(server.requests).toHaveLength(2);
      }
    );
  });
});
