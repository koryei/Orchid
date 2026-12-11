import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, AuthorizedBuyersMarketplaceClient, abortError, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { errorMessage, errorName, startMock, type MockServer } from "./mock";

let mock: MockServer;
let client: AuthorizedBuyersMarketplaceClient;

function makeClient(overrides: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): AuthorizedBuyersMarketplaceClient {
  return new AuthorizedBuyersMarketplaceClient({
    baseUrl: mock.url,
    maxRetries: 2,
    baseDelayMs: 1,
    ...overrides,
  });
}

/** A fetch that never settles until the request signal aborts. */
const abortableFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal === null || signal === undefined) {
      return;
    }
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
  });

beforeEach(() => {
  mock = startMock();
  client = makeClient();
});

afterEach(() => {
  mock.stop();
});

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    mock.enqueue(
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ error: { code: 429 } }) },
      { status: 200, body: JSON.stringify({ proposals: [{ name: "buyers/1/proposals/2" }] }) }
    );
    const page = await client.listProposals("buyers/1");
    expect(page.proposals?.[0]?.name).toBe("buyers/1/proposals/2");
    expect(mock.hits.length).toBe(2);
  });

  test("persistent 429 exhausts retries and surfaces the status", async () => {
    mock.setDefault({ status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ error: "slow down" }) });
    const error = await client.listProposals("buyers/1").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(mock.hits.length).toBe(3);
  });

  test("a long Retry-After is clamped so the client never stalls", async () => {
    mock.enqueue(
      { status: 429, headers: { "Retry-After": "3600" }, body: "{}" },
      { status: 200, body: JSON.stringify({ clients: [] }) }
    );
    const started = Date.now();
    const page = await client.listClients("buyers/1");
    expect(page.clients).toEqual([]);
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(mock.hits.length).toBe(2);
  });

  test("a malformed Retry-After header falls back to exponential backoff", async () => {
    mock.enqueue(
      { status: 429, headers: { "Retry-After": "soon" }, body: "{}" },
      { status: 429, headers: { "Retry-After": "" }, body: "{}" },
      { status: 200, body: JSON.stringify({ deals: [] }) }
    );
    const page = await client.listDeals("buyers/1/proposals/2");
    expect(page.deals).toEqual([]);
    expect(mock.hits.length).toBe(3);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504] as const) {
    test(`${status} is retried until the service recovers`, async () => {
      mock.enqueue({ status, body: JSON.stringify({ error: "upstream" }) }, { status, body: "" }, { status: 200, body: "{}" });
      const result = await client.getPublisherProfile("buyers/1/publisherProfiles/2");
      expect(result).toEqual({});
      expect(mock.hits.length).toBe(3);
    });
  }

  test("a 503 outage that never recovers throws ApiError with the last status", async () => {
    mock.setDefault({ status: 503, body: "unavailable" });
    const error = await client.listAuctionPackages("buyers/1").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(mock.hits.length).toBe(3);
  });

  test("a non-retryable 500 fails on the first attempt", async () => {
    mock.setDefault({ status: 500, body: JSON.stringify({ error: "boom" }) });
    const error = await client.listProposals("buyers/1").catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(500);
    expect(mock.hits.length).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    mock.setDefault({ hang: true });
    const slow = makeClient({ timeoutMs: 40, maxRetries: 0 });
    const error = await slow.listProposals("buyers/1").catch((caught: unknown) => caught);
    expect(errorName(error)).toBe("AbortError");
  });

  test("a hanging request is retried and can recover", async () => {
    mock.enqueue({ hang: true }, { status: 200, body: JSON.stringify({ proposals: [] }) });
    const slow = makeClient({ timeoutMs: 40, maxRetries: 1 });
    const page = await slow.listProposals("buyers/1");
    expect(page.proposals).toEqual([]);
    expect(mock.hits.length).toBe(2);
  });

  test("a caller AbortSignal cancels the in-flight request", async () => {
    const controller = new AbortController();
    const aborting = new AuthorizedBuyersMarketplaceClient({ fetch: abortableFetch, maxRetries: 0 });
    const pending = aborting.listProposals("buyers/1", {}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((caught: unknown) => caught);
    expect(errorName(error)).toBe("AbortError");
  });

  test("an already-aborted signal never issues a request", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await client.listProposals("buyers/1", {}, { signal: controller.signal }).catch((caught: unknown) => caught);
    expect(errorName(error)).toBe("AbortError");
    expect(mock.hits.length).toBe(0);
  });
});

describe("chaos: malformed, truncated and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    mock.setDefault({ status: 200, body: '{"proposals": [' });
    const error = await client.listProposals("buyers/1").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(errorMessage(error)).toContain("Malformed JSON");
  });

  test("a truncated streamed body is rejected instead of returning partial data", async () => {
    mock.setDefault({ status: 200, truncated: true, body: JSON.stringify({ proposals: [{ name: "buyers/1/proposals/2" }] }) });
    const error = await client.listProposals("buyers/1").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });

  test("an empty 204 response resolves to undefined", async () => {
    mock.setDefault({ status: 204, body: "" });
    const result = await client.deleteClientUser("buyers/1/clients/2/users/3");
    expect(result).toBeUndefined();
  });

  test("a 204 response never throws even when a body is supplied", async () => {
    mock.setDefault({ status: 204, body: JSON.stringify({ name: "buyers/1/clients/2/users/3" }) });
    const result = await client.activateClientUser("buyers/1/clients/2/users/3");
    expect(result).toBeUndefined();
  });

  test("non-JSON error bodies are preserved on the ApiError", async () => {
    mock.setDefault({ status: 404, body: "plain text not found" });
    const error = await client.getPublisherProfile("buyers/1/publisherProfiles/2").catch((caught: unknown) => caught);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toBe("plain text not found");
  });

  test("JSON null bodies are returned as null rather than dropped", async () => {
    mock.setDefault({ status: 200, body: "null" });
    const result = await client.getPublisherProfile("buyers/1/publisherProfiles/2");
    expect(result).toBeNull();
  });
});

describe("chaos: stateful sequences", () => {
  test("the mock records the method, path and query of every request", async () => {
    mock.enqueue(
      { status: 200, body: JSON.stringify({ clients: [] }) },
      { status: 200, body: JSON.stringify({ name: "buyers/1/clients/2" }) }
    );
    await client.listClients("buyers/1", { pageSize: 5, filter: "role=CLIENT_DEAL_VIEWER" });
    await client.createClient("buyers/1", { displayName: "Acme" });
    expect(mock.hits[0]?.method).toBe("GET");
    expect(mock.hits[0]?.path).toBe("/v1/buyers%2F1/clients");
    expect(mock.hits[0]?.search).toContain("pageSize=5");
    expect(mock.hits[1]?.method).toBe("POST");
  });

  test("a responder can drive per-request state (fail twice, then succeed)", async () => {
    mock.setResponder((_hit, index) => {
      if (index < 2) {
        return { status: index === 0 ? 503 : 429, headers: { "Retry-After": "0" }, body: "{}" };
      }
      return { status: 200, body: JSON.stringify({ finalizedDeals: [{ name: "buyers/1/finalizedDeals/2" }] }) };
    });
    const page = await client.listFinalizedDeals("buyers/1");
    expect(page.finalizedDeals?.[0]?.name).toBe("buyers/1/finalizedDeals/2");
    expect(mock.hits.length).toBe(3);
  });

  test("retries are bounded by maxRetries across a mixed outage", async () => {
    const bounded = makeClient({ maxRetries: 1 });
    mock.setDefault({ status: 502, body: "{}" });
    await bounded.listProposals("buyers/1").catch(() => undefined);
    expect(mock.hits.length).toBe(2);
  });

  test("MCP tools surface chaos failures as redacted error results", async () => {
    mock.setDefault({ status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ error: "quota" }) });
    const server = createMcpServer(makeClient({ maxRetries: 0 }));
    const result = await server.callTool("buyers_proposals_list", { parent: "buyers/1", accessToken: "sk_live_secret" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("429");
    expect(result.content[0]?.text).not.toContain("sk_live_secret");
  });

  test("MCP tools recover once the mock stops failing", async () => {
    mock.enqueue({ status: 503, body: "{}" }, { status: 200, body: JSON.stringify({ clients: [{ name: "buyers/1/clients/2" }] }) });
    const server = createMcpServer(makeClient({ maxRetries: 1 }));
    const result = await server.callTool("buyers_clients_list", { parent: "buyers/1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("buyers/1/clients/2");
  });

  test("concurrent requests against a flaky mock all settle", async () => {
    mock.setResponder((_hit, index) => {
      if (index % 3 === 0) {
        return { status: 503, body: "{}" };
      }
      return { status: 200, body: JSON.stringify({ proposals: [{ name: `p/${index}` }] }) };
    });
    const results = await Promise.allSettled(Array.from({ length: 6 }, (_unused, index) => client.listProposals(`buyers/${index}`)));
    expect(results.length).toBe(6);
    expect(results.filter((entry) => entry.status === "fulfilled").length).toBeGreaterThan(0);
  });

  test("slow but in-budget responses are not aborted", async () => {
    mock.setDefault({ status: 200, body: JSON.stringify({ clients: [] }), delayMs: 25 });
    const patient = makeClient({ timeoutMs: 2_000, maxRetries: 0 });
    const page = await patient.listClients("buyers/1");
    expect(page.clients).toEqual([]);
  });
});
