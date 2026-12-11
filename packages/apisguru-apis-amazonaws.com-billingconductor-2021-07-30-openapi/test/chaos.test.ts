import { describe, expect, test } from "bun:test";
import { BillingConductorApiError, BillingConductorClient } from "../src/client";
import { callTool } from "../src/mcp";
import {
  capture,
  jsonResponse,
  sequence,
  statusResponse,
  withChaos,
  type ChaosOutcome,
} from "./chaos-harness";

/** Client pointed at a chaos server, with retries and timeouts tuned for tests. */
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

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("retries a 429 that carries Retry-After and then succeeds", async () => {
    await withChaos(
      sequence([statusResponse(429, { "Retry-After": "0" }), jsonResponse({ BillingGroups: [] })]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const res = await client.listBillingGroups();
        expect(res.BillingGroups).toEqual([]);
        expect(server.requests).toHaveLength(2);
        expect(server.requests[0]?.path).toBe("/list-billing-groups");
      }
    );
  });

  test("waits for the Retry-After delay before the next attempt", async () => {
    await withChaos(
      sequence([statusResponse(429, { "Retry-After": "0.2" }), jsonResponse({ Arn: "arn-ok" })]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const started = performance.now();
        const res = await client.deletePricingPlan({ Arn: "abcdefghij" });
        const elapsed = performance.now() - started;
        expect(res.Arn).toBe("arn-ok");
        expect(elapsed).toBeGreaterThanOrEqual(150);
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("falls back to linear backoff when Retry-After is not numeric", async () => {
    await withChaos(
      sequence([
        statusResponse(429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
        jsonResponse({ Arn: "arn-ok" }),
      ]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const res = await client.deleteBillingGroup({ Arn: "123456789012" });
        expect(res.Arn).toBe("arn-ok");
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("surfaces the 429 as an API error once retries are exhausted", async () => {
    await withChaos(sequence([statusResponse(429, { "Retry-After": "0" })]), async (server) => {
      const client = chaosClient(server.baseUrl, { maxRetries: 2 });
      const outcome = await capture(client.listPricingRules({}));
      expect(outcome).toBeInstanceOf(BillingConductorApiError);
      expect((outcome as BillingConductorApiError).status).toBe(429);
      expect(server.requests).toHaveLength(3);
    });
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and succeeds", async () => {
    await withChaos(
      sequence([statusResponse(502, {}, "bad gateway"), jsonResponse({ PricingPlans: [] })]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const res = await client.listPricingPlans();
        expect(res.PricingPlans).toEqual([]);
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("walks through 503 then 504 then success", async () => {
    await withChaos(
      sequence([
        statusResponse(503),
        statusResponse(504),
        jsonResponse({ BillingGroups: [{ Name: "family" }] }),
      ]),
      async (server) => {
        const client = chaosClient(server.baseUrl, { maxRetries: 3 });
        const res = await client.listBillingGroups();
        expect(res.BillingGroups?.[0]?.Name).toBe("family");
        expect(server.requests).toHaveLength(3);
      }
    );
  });

  test("retries a 500 exactly maxRetries times before failing", async () => {
    await withChaos(sequence([statusResponse(500, {}, "boom")]), async (server) => {
      const client = chaosClient(server.baseUrl, { maxRetries: 1 });
      const outcome = await capture(client.listCustomLineItems());
      expect(outcome).toBeInstanceOf(BillingConductorApiError);
      expect((outcome as BillingConductorApiError).status).toBe(500);
      expect(server.requests).toHaveLength(2);
    });
  });

  test("replays the same request body on every retry", async () => {
    await withChaos(
      sequence([statusResponse(503), statusResponse(503), jsonResponse({ Arn: "arn-ok" })]),
      async (server) => {
        const client = chaosClient(server.baseUrl, { maxRetries: 2 });
        await client.createPricingPlan({ Name: "plan", Description: "chaos" });
        expect(server.requests).toHaveLength(3);
        const bodies = server.requests.map((r) => r.body);
        expect(new Set(bodies).size).toBe(1);
        expect(JSON.parse(bodies[0] ?? "{}")).toEqual({ Name: "plan", Description: "chaos" });
      }
    );
  });

  test("does not retry a non retryable 400", async () => {
    await withChaos(sequence([jsonResponse({ message: "invalid" }, 400)]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(BillingConductorApiError);
      expect((outcome as BillingConductorApiError).status).toBe(400);
      expect(server.requests).toHaveLength(1);
    });
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    await withChaos(sequence(["hang"]), async (server) => {
      const client = chaosClient(server.baseUrl, { timeoutMs: 20, maxRetries: 0 });
      const started = performance.now();
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect(performance.now() - started).toBeLessThan(1000);
      expect(server.requests).toHaveLength(1);
    });
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const outcomes: ChaosOutcome[] = ["hang", jsonResponse({ BillingGroups: [] })];
    await withChaos(sequence(outcomes), async (server) => {
      const client = chaosClient(server.baseUrl, { timeoutMs: 20, maxRetries: 1 });
      const res = await client.listBillingGroups();
      expect(res.BillingGroups).toEqual([]);
      expect(server.requests).toHaveLength(2);
    });
  });

  test("gives up after every attempt times out", async () => {
    await withChaos(sequence(["hang"]), async (server) => {
      const client = chaosClient(server.baseUrl, { timeoutMs: 20, maxRetries: 2 });
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect(server.requests).toHaveLength(3);
    });
  });

  test("does not dispatch when the external signal is already aborted", async () => {
    await withChaos(sequence([jsonResponse({})]), async (server) => {
      const controller = new AbortController();
      controller.abort();
      const client = new BillingConductorClient({
        baseUrl: server.baseUrl,
        signal: controller.signal,
        maxRetries: 0,
      });
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(Error);
      expect(server.requests).toHaveLength(0);
    });
  });

  test("stops retrying when the external signal aborts during backoff", async () => {
    await withChaos(
      sequence([statusResponse(429, { "Retry-After": "0.2" }), jsonResponse({})]),
      async (server) => {
        const controller = new AbortController();
        const client = new BillingConductorClient({
          baseUrl: server.baseUrl,
          signal: controller.signal,
          maxRetries: 2,
        });
        const pending = capture(client.listBillingGroups());
        await Bun.sleep(50);
        controller.abort();
        const outcome = await pending;
        expect(outcome).toBeInstanceOf(Error);
        expect(server.requests).toHaveLength(1);
      }
    );
  });
});

describe("chaos: malformed and empty responses", () => {
  test("returns the raw text when a 200 body is not valid JSON", async () => {
    await withChaos(
      sequence([statusResponse(200, { "Content-Type": "application/json" }, '{"broken":')]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const res: unknown = await client.listBillingGroups();
        expect(res).toBe('{"broken":');
      }
    );
  });

  test("keeps the malformed error body attached to the API error", async () => {
    await withChaos(sequence([statusResponse(403, {}, "AccessDeniedException: nope")]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const outcome = await capture(client.listBillingGroups());
      expect(outcome).toBeInstanceOf(BillingConductorApiError);
      const error = outcome as BillingConductorApiError;
      expect(error.status).toBe(403);
      expect(error.body).toBe("AccessDeniedException: nope");
    });
  });

  test("returns undefined for an empty 204 response", async () => {
    await withChaos(sequence([statusResponse(204)]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const res = await client.tagResource("arn:aws:bc::1:billinggroup/2", { Tags: { a: "b" } });
      expect(res).toBeUndefined();
      expect(server.requests).toHaveLength(1);
    });
  });

  test("returns undefined for an empty 200 body", async () => {
    await withChaos(sequence([statusResponse(200)]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const res = await client.untagResource("arn:aws:bc::1:billinggroup/2", ["team"]);
      expect(res).toBeUndefined();
      expect(server.requests[0]?.query.tagKeys).toEqual(["team"]);
    });
  });

  test("handles a truncated JSON array without throwing", async () => {
    await withChaos(sequence([statusResponse(200, {}, '[{"Name":"a"},')]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const res: unknown = await client.listPricingRules();
      expect(typeof res).toBe("string");
    });
  });
});

describe("chaos: MCP dispatch over a flaky transport", () => {
  test("MCP tool handler rides out a 503 and returns the payload", async () => {
    await withChaos(
      sequence([statusResponse(503), jsonResponse({ BillingGroups: [{ Name: "mcp" }] })]),
      async (server) => {
        const client = chaosClient(server.baseUrl);
        const res = (await callTool("ListBillingGroups", { BillingPeriod: "2024-01" }, client)) as {
          BillingGroups?: Array<{ Name?: string }>;
        };
        expect(res.BillingGroups?.[0]?.Name).toBe("mcp");
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("MCP tool handler rejects bad input without touching the network", async () => {
    await withChaos(sequence([jsonResponse({})]), async (server) => {
      const client = chaosClient(server.baseUrl);
      const outcome = await capture(callTool("CreatePricingRule", { Name: "rule" }, client));
      expect(outcome).toBeInstanceOf(Error);
      expect(server.requests).toHaveLength(0);
    });
  });

  test("MCP tool handler surfaces a permanent outage as an API error", async () => {
    await withChaos(sequence([statusResponse(502)]), async (server) => {
      const client = chaosClient(server.baseUrl, { maxRetries: 1 });
      const outcome = await capture(callTool("ListPricingPlans", {}, client));
      expect(outcome).toBeInstanceOf(BillingConductorApiError);
      expect(server.requests).toHaveLength(2);
    });
  });
});

describe("chaos: stateful mock server", () => {
  test("keeps state across requests and paginates it", async () => {
    const created: string[] = [];
    await withChaos(
      (request) => {
        if (request.path === "/create-billing-group") {
          const parsed = JSON.parse(request.body) as { Name?: string };
          created.push(parsed.Name ?? "");
          return jsonResponse({ Arn: `arn:${parsed.Name ?? ""}` });
        }
        return jsonResponse({ BillingGroups: created.map((name) => ({ Name: name })) });
      },
      async (server) => {
        const client = chaosClient(server.baseUrl);
        await client.createBillingGroup({
          Name: "first",
          AccountGrouping: { LinkedAccountIds: ["111122223333"] },
          ComputationPreference: { PricingPlanArn: "abcdefghij" },
        });
        await client.createBillingGroup({
          Name: "second",
          AccountGrouping: { LinkedAccountIds: ["111122223333"] },
          ComputationPreference: { PricingPlanArn: "abcdefghij" },
        });
        const res = await client.listBillingGroups();
        expect(res.BillingGroups?.map((g) => g.Name)).toEqual(["first", "second"]);
        expect(server.requests).toHaveLength(3);
      }
    );
  });
});
