import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type NetAppAccount } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { startMockServer, type MockServer } from "./mock";

const SUB = "sub-1";
const RG = "rg-1";
const ACCOUNT = "account-1";
const POOL = "pool-1";
const VOLUME = "volume-1";
const SNAPSHOT = "snapshot-1";

const ACCOUNT_BODY: NetAppAccount = { location: "eastus", properties: { provisioningState: "Succeeded" } };

const accountParams = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };
const poolParams = { ...accountParams, poolName: POOL };
const snapshotParams = { ...poolParams, volumeName: VOLUME, snapshotName: SNAPSHOT };

let server: MockServer;

beforeEach(() => {
  server = startMockServer();
});

afterEach(() => {
  server.stop();
});

function client(overrides: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.origin,
    maxRetries: overrides.maxRetries ?? 2,
    baseDelayMs: overrides.baseDelayMs ?? 1,
    timeoutMs: overrides.timeoutMs ?? 5_000,
  });
}

describe("chaos http: 429 rate limiting", () => {
  test("retries a 429 honouring Retry-After before succeeding", async () => {
    server.enqueue(
      { status: 429, body: JSON.stringify({ message: "slow down" }), headers: { "Retry-After": "0.05" } },
      { status: 200, body: JSON.stringify(ACCOUNT_BODY) }
    );
    const started = Date.now();
    const result = await client({ maxRetries: 2, baseDelayMs: 1 }).accountsGet(accountParams);
    const elapsed = Date.now() - started;
    expect(result).toEqual(ACCOUNT_BODY);
    expect(server.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("exhausts retries on a persistent 429 and surfaces ApiError", async () => {
    const body = { code: "429", message: "throttled" };
    server.setFallback({ status: 429, body: JSON.stringify(body), headers: { "Retry-After": "0" } });
    const error = await client({ maxRetries: 1 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual(body);
    }
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos http: 5xx transient outages", () => {
  test("recovers through 502, 503 and 504", async () => {
    server.enqueue(
      { status: 502, body: JSON.stringify({ message: "bad gateway" }) },
      { status: 503, body: JSON.stringify({ message: "unavailable" }) },
      { status: 504, body: JSON.stringify({ message: "gateway timeout" }) },
      { status: 200, body: JSON.stringify(ACCOUNT_BODY) }
    );
    const result = await client({ maxRetries: 3 }).accountsGet(accountParams);
    expect(result).toEqual(ACCOUNT_BODY);
    expect(server.requests).toHaveLength(4);
  });

  test("gives up after the last transient failure with a 504 ApiError", async () => {
    server.setFallback({ status: 504, body: JSON.stringify({ message: "still down" }) });
    const error = await client({ maxRetries: 2 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a 400 client error", async () => {
    server.setFallback({ status: 400, body: JSON.stringify({ message: "bad request" }) });
    await expect(client({ maxRetries: 3 }).operationsList()).rejects.toThrow("HTTP 400");
    expect(server.requests).toHaveLength(1);
  });

  test("re-sends the JSON body on every retry attempt", async () => {
    server.enqueue(
      { status: 503, body: JSON.stringify({ message: "unavailable" }) },
      { status: 201, body: JSON.stringify(ACCOUNT_BODY) }
    );
    const result = await client({ maxRetries: 1 }).accountsCreateOrUpdate(accountParams, ACCOUNT_BODY);
    expect(result).toEqual(ACCOUNT_BODY);
    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.method).toBe("PUT");
      expect(JSON.parse(request.body)).toEqual(ACCOUNT_BODY);
    }
  });
});

describe("chaos http: timeouts", () => {
  test("aborts a hanging response with the per-attempt timeout", async () => {
    server.setFallback({ status: 200, body: JSON.stringify(ACCOUNT_BODY), delayMs: 150 });
    await expect(client({ maxRetries: 0, timeoutMs: 25 }).accountsGet(accountParams)).rejects.toThrow();
    expect(server.requests).toHaveLength(1);
  });

  test("retries a timed-out attempt up to maxRetries", async () => {
    server.setFallback({ status: 200, body: JSON.stringify(ACCOUNT_BODY), delayMs: 150 });
    await expect(client({ maxRetries: 2, timeoutMs: 20 }).accountsGet(accountParams)).rejects.toThrow();
    expect(server.requests).toHaveLength(3);
  });
});

describe("chaos http: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    server.setFallback({ status: 200, body: "{not-json" });
    const error = await client({ maxRetries: 0 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("returns the raw text body for malformed JSON on an error response", async () => {
    server.setFallback({ status: 500, body: "<html>boom</html>" });
    const error = await client({ maxRetries: 0 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    server.setFallback({ status: 204 });
    expect(await client().volumesDelete({ ...poolParams, volumeName: VOLUME })).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("returns undefined for an empty 202 long-running response", async () => {
    server.setFallback({ status: 202 });
    expect(await client().poolsDelete(poolParams)).toBeUndefined();
    expect(await client().snapshotsDelete(snapshotParams)).toBeUndefined();
  });

  test("returns undefined for a 200 with an empty body", async () => {
    server.setFallback({ status: 200, body: "" });
    expect(await client().operationsList()).toBeUndefined();
  });
});

describe("chaos http: request shape", () => {
  test("encodes path parameters and sends api-version plus bearer auth", async () => {
    server.setFallback({ status: 200, body: JSON.stringify(ACCOUNT_BODY) });
    const authed = new OrchidClient({ baseUrl: server.origin, accessToken: "tok-123", maxRetries: 0 });
    await authed.accountsGet({ subscriptionId: "sub 1", resourceGroupName: RG, accountName: ACCOUNT });
    const request = server.requests[0];
    expect(request?.path).toBe(
      `/subscriptions/sub%201/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}`
    );
    expect(request?.search).toBe("?api-version=2019-07-01");
    expect(request?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(request?.headers.get("Accept")).toBe("application/json");
  });
});

describe("chaos http: MCP server under the same mock", () => {
  test("retries a 429 then returns the serialized payload", async () => {
    const payload = { value: [{ name: "Microsoft.NetApp/netAppAccounts/read" }] };
    server.enqueue(
      { status: 429, body: JSON.stringify({ message: "slow down" }), headers: { "Retry-After": "0" } },
      { status: 200, body: JSON.stringify(payload) }
    );
    const mcp = createMcpServer(client({ maxRetries: 1 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(server.requests).toHaveLength(2);
  });

  test("reports an exhausted 503 with the status prefix", async () => {
    server.setFallback({ status: 503, body: JSON.stringify({ message: "unavailable" }) });
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("accounts_list", { subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("serializes an empty 204 delete as null", async () => {
    server.setFallback({ status: 204 });
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("pools_delete", poolParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("surfaces malformed JSON as an error result", async () => {
    server.setFallback({ status: 200, body: "{not-json" });
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("snapshots_get", snapshotParams);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("every SDK endpoint has a matching MCP tool", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(sdk.size).toBe(24);
    expect(mcp.size).toBe(24);
    for (const key of sdk) {
      expect(mcp.has(key)).toBe(true);
    }
  });
});
