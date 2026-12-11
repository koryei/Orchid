import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { jsonResponse, startMock } from "./chaos-server";

const PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  accountName: "sampleacct",
  locationName: "japaneast",
  applicationId: "app1",
  version: "1.0",
  certificateName: "SHA1-abc",
  poolName: "testpool",
  ifMatch: "*",
  ifNoneMatch: "*",
  maxresults: 1,
  select: "properties",
  filter: "startswith(name, 'a')",
};

describe("table dispatch", () => {
  test("GET endpoints never send a body", async () => {
    const server = startMock(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
    const pool = await client.poolGet({ ...PARAMS, poolName: "testpool" });
    expect(pool).toEqual({ value: [] } as unknown as typeof pool);
    await client.operationsList();
    server.stop();
    expect(server.calls).toHaveLength(2);
    expect(server.calls.every((call) => call.body === null)).toBe(true);
    expect(server.calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("every endpoint of the table has an installed method", () => {
    const client = new OrchidClient();
    const missing = SDK_ENDPOINTS.filter((endpoint) => {
      const [resource, action] = endpoint.operationId.split("_");
      const head = (resource ?? "").charAt(0).toLowerCase() + (resource ?? "").slice(1);
      const name =
        action === undefined || action.length === 0
          ? head
          : `${head}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
      return typeof (client as unknown as Record<string, unknown>)[name] !== "function";
    });
    expect(missing).toEqual([]);
  });
});
