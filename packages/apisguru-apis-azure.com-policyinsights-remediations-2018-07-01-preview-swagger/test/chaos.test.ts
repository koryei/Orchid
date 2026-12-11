import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, RemediationsClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosMock, type ChaosMock } from "./mock-server";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const REMEDIATION = "storageRemediation";
const TOKEN = "chaos-bearer-token";

let mock: ChaosMock;
let client: RemediationsClient;

beforeAll(async () => {
  mock = await startChaosMock();
});

afterAll(() => {
  mock.stop();
});

beforeEach(() => {
  mock.reset();
  client = new RemediationsClient({ baseUrl: mock.baseUrl, token: TOKEN, baseDelayMs: 1, maxRetries: 2 });
});

describe("chaos: 429 rate limiting", () => {
  test("retries after Retry-After seconds and then succeeds", async () => {
    mock.script(
      { status: 429, body: { error: { code: "TooManyRequests" } }, headers: { "Retry-After": "1" } },
      { status: 200, body: { value: [] } }
    );
    const started = Date.now();
    const result = await client.listForSubscription(SUBSCRIPTION);
    expect(result).toEqual({ value: [] });
    expect(mock.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    mock.script(
      { status: 429, headers: { "Retry-After": "86400" } },
      { status: 200, body: { value: [{ name: REMEDIATION }] } }
    );
    const started = Date.now();
    const result = await client.listForSubscription(SUBSCRIPTION);
    expect(result.value).toHaveLength(1);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    mock.script({ status: 429 }, { status: 429 }, { status: 200, body: { name: REMEDIATION } });
    const slow = new RemediationsClient({ baseUrl: mock.baseUrl, baseDelayMs: 5, maxRetries: 3 });
    await expect(slow.getAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toEqual({ name: REMEDIATION });
    expect(mock.requests).toHaveLength(3);
  });

  test("surfaces an ApiError carrying the 429 body once retries are exhausted", async () => {
    mock.always({ status: 429, body: { error: { message: "throttled" } } });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { message: "throttled" } });
    }
    expect(mock.requests).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers on the next attempt`, async () => {
      mock.script({ status, body: { error: { message: "upstream" } } }, { status: 200, body: { name: REMEDIATION } });
      await expect(client.getAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toEqual({ name: REMEDIATION });
      expect(mock.requests).toHaveLength(2);
    });
  }

  test("retries a run of 503s up to maxRetries then throws", async () => {
    mock.always({ status: 503, raw: "service unavailable" });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("service unavailable");
    }
    expect(mock.requests).toHaveLength(3);
  });

  test("does not retry a 500 and returns the parsed error body", async () => {
    mock.always({ status: 500, body: { error: { code: "InternalError" } } });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(mock.requests).toHaveLength(1);
  });

  test("network failures are retried and finally reported with the last message", async () => {
    const failing = new RemediationsClient({
      baseUrl: mock.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      fetch: async () => {
        throw new Error("socket hang up");
      },
    });
    await expect(failing.getAtSubscription(SUBSCRIPTION, REMEDIATION)).rejects.toThrow("socket hang up");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    mock.always({ status: 200, hang: true });
    const quick = new RemediationsClient({ baseUrl: mock.baseUrl, timeoutMs: 25, maxRetries: 0 });
    const started = Date.now();
    await expect(quick.getAtSubscription(SUBSCRIPTION, REMEDIATION)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("a caller supplied AbortSignal cancels an in-flight request", async () => {
    mock.always({ status: 200, hang: true });
    const controller = new AbortController();
    const slow = new RemediationsClient({ baseUrl: mock.baseUrl, timeoutMs: 5000, maxRetries: 0 });
    const pending = slow.getAtSubscription(SUBSCRIPTION, REMEDIATION, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
  });

  test("a slow but successful response still resolves", async () => {
    mock.always({ status: 200, body: { name: REMEDIATION }, delayMs: 20 });
    const patient = new RemediationsClient({ baseUrl: mock.baseUrl, timeoutMs: 5000 });
    await expect(patient.getAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toEqual({ name: REMEDIATION });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is reported as a malformed payload", async () => {
    mock.always({ status: 200, raw: '{"value":[{"name":"half' });
    const error = await client.listForSubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error response is kept as raw text", async () => {
    mock.always({ status: 500, raw: "<html>gateway exploded</html>" });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>gateway exploded</html>");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    mock.always({ status: 204 });
    await expect(client.deleteAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toBeUndefined();
  });

  test("an empty 200 body also resolves to undefined", async () => {
    mock.always({ status: 200 });
    await expect(client.getAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toBeUndefined();
  });

  test("a JSON null body is preserved as null", async () => {
    mock.always({ status: 200, raw: "null" });
    await expect(client.getAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toBeNull();
  });

  test("a successful cancel returns the updated remediation", async () => {
    mock.always({ status: 200, body: { name: REMEDIATION, properties: { provisioningState: "Canceled" } } });
    const canceled = await client.cancelAtResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, REMEDIATION);
    expect(canceled.properties?.provisioningState).toBe("Canceled");
    expect(mock.requests[0]?.method).toBe("POST");
  });
});

describe("chaos: request shape", () => {
  test("every request carries api-version and the bearer token", async () => {
    mock.always({ status: 200, body: { value: [] } });
    await client.listForResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, { top: 3 });
    const call = mock.requests[0];
    expect(call?.query["api-version"]).toBe("2018-07-01-preview");
    expect(call?.query["$top"]).toBe("3");
    expect(call?.authorization).toBe(`Bearer ${TOKEN}`);
    expect(call?.path).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PolicyInsights/remediations`
    );
  });

  test("PUT bodies round-trip through the socket as JSON", async () => {
    mock.always({ status: 200, body: { name: REMEDIATION } });
    const body = { properties: { policyAssignmentId: "/providers/x", filters: { locations: ["eastus"] } } };
    await client.createOrUpdateAtSubscription(SUBSCRIPTION, REMEDIATION, body);
    expect(JSON.parse(mock.requests[0]?.body ?? "null")).toEqual(body);
    expect(mock.requests[0]?.method).toBe("PUT");
  });

  test("a mixed outage sequence still ends in a successful MCP tool call", async () => {
    mock.script(
      { status: 503 },
      { status: 429, headers: { "Retry-After": "0" } },
      { status: 200, body: { value: [{ name: REMEDIATION }] } }
    );
    const server = createMcpServer(new RemediationsClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 3 }));
    const result = await server.callTool("remediations_list_for_subscription", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ value: [{ name: REMEDIATION }] });
    expect(mock.requests).toHaveLength(3);
  });

  test("MCP tool errors keep the HTTP status prefix under chaos", async () => {
    mock.always({ status: 504 });
    const server = createMcpServer(new RemediationsClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("remediations_get_at_subscription", {
      subscriptionId: SUBSCRIPTION,
      remediationName: REMEDIATION,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("504:")).toBe(true);
  });
});
