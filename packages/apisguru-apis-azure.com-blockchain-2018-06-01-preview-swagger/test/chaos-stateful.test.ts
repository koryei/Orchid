import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const SUB = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RG = "mygroup";
const MEMBER = "contosemember1";
const NODE = "txnode2";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 response is an ApiError", async () => {
    const fetch: FetchLike = async () => new Response("{not-json", { status: 200 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("truncated JSON stream chunk is reported as malformed", async () => {
    const fetch: FetchLike = async () => new Response('{"value":[{"name":"half', { status: 200 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.blockchainMembersList(SUB, RG)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const fetch: FetchLike = async () => new Response("<html>bad gateway</html>", { status: 400 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.blockchainMembersGet(SUB, RG, MEMBER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 200 body resolves to undefined", async () => {
    const fetch: FetchLike = async () => new Response("", { status: 200 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.blockchainMemberOperationResultsGet(SUB, "southeastasia", "op1")).resolves.toBeUndefined();
  });

  test("an empty 204 body resolves to undefined for DELETE", async () => {
    const fetch: FetchLike = async () => new Response(null, { status: 204 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.blockchainMembersDelete(SUB, RG, MEMBER)).resolves.toBeUndefined();
    await expect(client.transactionNodesDelete(SUB, RG, MEMBER, NODE)).resolves.toBeUndefined();
  });

  test("an empty 202 body resolves to undefined for PUT", async () => {
    const fetch: FetchLike = async () => new Response(null, { status: 202 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.transactionNodesCreate(SUB, RG, MEMBER, NODE, { location: "southeastasia" })
    ).resolves.toBeUndefined();
  });

  test("a JSON null body is preserved as null", async () => {
    const fetch: FetchLike = async () => new Response("null", { status: 200 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.skusList(SUB)).resolves.toBeNull();
  });
});

type Scenario = "ok" | "throttled" | "flaky" | "hang" | "garbage" | "empty" | "boom" | "rotating";

interface ChaosState {
  scenario: Scenario;
  hits: number;
}

const state: ChaosState = { scenario: "ok", hits: 0 };

const server = Bun.serve({
  port: 0,
  async fetch() {
    state.hits += 1;
    const hit = state.hits;
    switch (state.scenario) {
      case "throttled":
        return hit === 1 ? json({ message: "throttled" }, 429) : json({ value: [{ name: "after-throttle" }] });
      case "flaky":
        if (hit === 1) return json({ message: "unavailable" }, 503);
        if (hit === 2) return json({ message: "bad gateway" }, 502);
        return json({ value: [{ name: "recovered" }] });
      case "hang":
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 500);
        });
        return json({ value: [] });
      case "garbage":
        return new Response("}{", { status: 200 });
      case "empty":
        return new Response(null, { status: 204 });
      case "boom":
        return json({ message: "server exploded" }, 500);
      case "rotating":
        return json({ keys: [{ keyName: `key-${hit}`, value: "rotated" }] });
      default:
        return json({ name: MEMBER, hit });
    }
  },
});

afterAll(() => {
  server.stop(true);
});

const baseUrl = `http://127.0.0.1:${server.port}`;

function scenario(next: Scenario): void {
  state.scenario = next;
  state.hits = 0;
}

function localClient(options: { timeoutMs?: number; maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({ baseUrl, timeoutMs: options.timeoutMs ?? 5000, maxRetries: options.maxRetries ?? 2 });
}

describe("chaos: stateful Bun.serve mock", () => {
  test("a 429 from the mock server is retried and then succeeds", async () => {
    scenario("throttled");
    const result = await localClient().blockchainMembersList(SUB, RG);
    expect(result).toEqual({ value: [{ name: "after-throttle" }] });
    expect(state.hits).toBe(2);
  });

  test("503 then 502 from the mock server are both retried", async () => {
    scenario("flaky");
    const result = await localClient().blockchainMembersListAll(SUB);
    expect(result).toEqual({ value: [{ name: "recovered" }] });
    expect(state.hits).toBe(3);
  });

  test("the mock server's hanging route is aborted by the client timeout", async () => {
    scenario("hang");
    await expect(localClient({ timeoutMs: 50, maxRetries: 0 }).transactionNodesList(SUB, RG, MEMBER)).rejects.toThrow(
      "aborted"
    );
  });

  test("the mock server's garbage route raises malformed JSON", async () => {
    scenario("garbage");
    await expect(
      localClient({ maxRetries: 0 }).blockchainMembersListConsortiumMembers(SUB, RG, MEMBER)
    ).rejects.toThrow("Malformed JSON response");
  });

  test("the mock server's empty 204 route resolves to undefined", async () => {
    scenario("empty");
    await expect(localClient({ maxRetries: 0 }).blockchainMembersDelete(SUB, RG, MEMBER)).resolves.toBeUndefined();
  });

  test("the mock server's 500 route surfaces ApiError", async () => {
    scenario("boom");
    const error = await localClient({ maxRetries: 0 })
      .skusList(SUB)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ message: "server exploded" });
    }
  });

  test("the mock server's rotating route returns a new key per request", async () => {
    scenario("rotating");
    const client = localClient();
    const first = await client.transactionNodesListApiKeys(SUB, RG, MEMBER, NODE);
    const second = await client.transactionNodesListApiKeys(SUB, RG, MEMBER, NODE);
    expect(first.keys?.[0]?.keyName).toBe("key-1");
    expect(second.keys?.[0]?.keyName).toBe("key-2");
  });
});
