import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { FinSpaceDataApiError, FinSpaceDataClient } from "../src/client";
import { callTool } from "../src/mcp";
import { startMock, statusStep, type MockServer } from "./mock";

let server: MockServer;

beforeEach(() => {
  server = startMock();
});

afterEach(() => {
  server.stop();
});

/**
 * Token supplier backed by the mock's stateful OAuth endpoint. A failed
 * refresh rejects so the client can surface it and retry on the next call.
 */
async function fetchToken(): Promise<string> {
  const response = await fetch(`${server.baseUrl}/oauth/token`, { method: "POST" });
  if (!response.ok) {
    const body = (await response.json()) as { message?: string };
    throw new Error(body.message ?? `token endpoint failed with ${response.status}`);
  }
  const body = (await response.json()) as { accessToken: string };
  return body.accessToken;
}

function client(maxRetries = 0): FinSpaceDataClient {
  return new FinSpaceDataClient({
    baseUrl: server.baseUrl,
    maxRetries,
    getToken: fetchToken,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("chaos: OAuth single-flight refresh", () => {
  test("twenty concurrent calls trigger exactly one refresh", async () => {
    server.state.tokenDelayMs = 25;
    const sdk = client();

    await Promise.all(
      Array.from({ length: 20 }, (_value, index) => sdk.getUser({ userId: `u${index}` }))
    );

    expect(server.state.tokenRequests).toBe(1);
    expect(server.state.requests).toHaveLength(21);
  });

  test("all concurrent callers see the same bearer token", async () => {
    server.state.tokenDelayMs = 10;
    const sdk = client();

    await Promise.all([sdk.getUser({ userId: "a" }), sdk.getUser({ userId: "b" })]);

    const auths = server.state.requests
      .filter((request) => request.path !== "/oauth/token")
      .map((request) => request.auth);
    expect(auths).toEqual(["Bearer token-1", "Bearer token-1"]);
  });

  test("a refresh failure is shared, then a later call retries the refresh", async () => {
    server.state.tokenFailures = 1;
    const sdk = client();

    const results = await Promise.allSettled([
      sdk.getUser({ userId: "a" }),
      sdk.getUser({ userId: "b" }),
    ]);

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(server.state.tokenRequests).toBe(1);

    await sdk.getUser({ userId: "c" });
    expect(server.state.tokenRequests).toBe(2);
  });

  test("a refresh failure rejects with the token endpoint error", async () => {
    server.state.tokenFailures = 1;
    let message = "";
    try {
      await client().getUser({ userId: "a" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toMatch(/refresh failed/);
    expect(server.state.requests).toHaveLength(1);
  });

  test("a released token is refreshed again on the next call", async () => {
    const sdk = client();
    await sdk.getUser({ userId: "a" });
    sdk.releaseToken();
    await sdk.getUser({ userId: "b" });

    expect(server.state.tokenRequests).toBe(2);
  });

  test("many calls reuse one issued token", async () => {
    const sdk = client();
    await sdk.getUser({ userId: "a" });
    await sleep(1);
    await sdk.getUser({ userId: "b" });

    expect(server.state.tokenRequests).toBe(1);
  });

  test("retries inside one call do not refresh the token again", async () => {
    server.state.tokenDelayMs = 5;
    server.state.script = [statusStep(503)];
    const sdk = client(2);

    await sdk.getUser({ userId: "a" });

    expect(server.state.tokenRequests).toBe(1);
    const userRequests = server.state.requests.filter((request) => request.path === "/user/a");
    expect(userRequests).toHaveLength(2);
  });

  test("no token supplier means no Authorization header", async () => {
    const sdk = new FinSpaceDataClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    await sdk.getUser({ userId: "a" });

    expect(server.state.requests[0]?.auth).toBeNull();
  });

  test("MCP tool handlers go through the same single-flight refresh", async () => {
    server.state.tokenDelayMs = 10;
    const sdk = client();

    await Promise.all([
      callTool("GetUser", { userId: "a" }, sdk),
      callTool("ListDatasets", {}, sdk),
      callTool("ListUsers", { maxResults: 3 }, sdk),
    ]);

    expect(server.state.tokenRequests).toBe(1);
    expect(server.state.requests).toHaveLength(4);
  });
});

describe("chaos: stateful request sequencing", () => {
  test("a failing MCP tool surfaces the SDK error status", async () => {
    server.state.script = [statusStep(403, { message: "denied" })];

    let caught: unknown;
    try {
      await callTool("GetDataset", { datasetId: "ds1" }, client());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(FinSpaceDataApiError);
    expect((caught as FinSpaceDataApiError).status).toBe(403);
  });

  test("each request carries the method and path of its operation", async () => {
    const sdk = new FinSpaceDataClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    await sdk.getDataset({ datasetId: "ds1" });
    await sdk.deleteDataset({ datasetId: "ds1", clientToken: "tok" });
    await sdk.updateDataset({ datasetId: "ds1", datasetTitle: "t", kind: "TABULAR" });

    expect(server.state.requests.map((request) => `${request.method} ${request.path}`)).toEqual([
      "GET /datasetsv2/ds1",
      "DELETE /datasetsv2/ds1",
      "PUT /datasetsv2/ds1",
    ]);
    expect(server.state.requests[1]?.search).toBe("?clientToken=tok");
  });

  test("paging parameters become query values", async () => {
    const sdk = new FinSpaceDataClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    await sdk.listUsers({ maxResults: 2, nextToken: "n1" });

    expect(server.state.requests[0]?.search).toBe("?maxResults=2&nextToken=n1");
  });

  test("a JSON body round-trips through the mock unchanged", async () => {
    const sdk = new FinSpaceDataClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const payload = {
      datasetTitle: "Sales",
      kind: "TABULAR",
      permissionGroupParams: { datasetPermissions: [{ permission: "ViewDatasetDetails" }] },
    };

    await sdk.createDataset(payload);

    expect(JSON.parse(server.state.requests[0]?.body ?? "{}")).toEqual(payload);
  });

  test("DELETE with no client token sends no query string", async () => {
    const sdk = new FinSpaceDataClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    await sdk.deletePermissionGroup({ permissionGroupId: "pg1" });

    expect(server.state.requests[0]?.search).toBe("");
  });
});
