import { describe, expect, test } from "bun:test";
import { KustoClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";
const DATABASE = "KustoDatabase8";
const LOCATION = "westus";

const SUB = { subscriptionId: SUBSCRIPTION };
const SCOPE = { ...SUB, resourceGroupName: RESOURCE_GROUP };
const CLUSTER_SCOPE = { ...SCOPE, clusterName: CLUSTER };
const DB_SCOPE = { ...CLUSTER_SCOPE, databaseName: DATABASE };

interface Call {
  readonly url: string;
  readonly method: string;
  readonly body: string | undefined;
}

function mockFetch(handler: (call: number) => Response = () => json({})): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function pathnameOf(call: Call | undefined): string {
  return new URL(call?.url ?? "").pathname;
}

describe("operation coverage: every table row dispatches to its own verb and path", () => {
  test("each SDK endpoint substitutes its path parameters and keeps its method", async () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const { fetch, calls } = mockFetch();
      const client = new KustoClient({ fetch });
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1] ?? "";
        params[name] = name === "subscriptionId" ? SUBSCRIPTION : name === "location" ? LOCATION : `${name}-value`;
      }
      await client.call(endpoint.operationId, params);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(endpoint.method);
      const expected = endpoint.path.replace(/\{([^}]+)\}/g, (_match, name: string) =>
        encodeURIComponent(params[name] ?? "")
      );
      expect(pathnameOf(calls[0])).toBe(expected);
      expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-21");
    }
  });
});

describe("operation coverage: cluster level actions", () => {
  test("Clusters_CheckNameAvailability encodes the location segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new KustoClient({ fetch });
    await expect(
      client.call("Clusters_CheckNameAvailability", {
        subscriptionId: SUBSCRIPTION,
        location: "West US",
        body: { name: CLUSTER, type: "Microsoft.Kusto/clusters" },
      })
    ).resolves.toEqual({ nameAvailable: true });
    expect(calls[0]?.method).toBe("POST");
    expect(pathnameOf(calls[0])).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Kusto/locations/West%20US/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: CLUSTER, type: "Microsoft.Kusto/clusters" });
  });

  test("Clusters_ListSkusByResource reads the cluster skus sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KustoClient({ fetch });
    await expect(client.call("Clusters_ListSkusByResource", CLUSTER_SCOPE)).resolves.toEqual({ value: [] });
    expect(calls[0]?.method).toBe("GET");
    expect(pathnameOf(calls[0])).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}/skus`
    );
  });

  test("Clusters_ListByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KustoClient({ fetch });
    await client.call("Clusters_ListByResourceGroup", SCOPE);
    expect(pathnameOf(calls[0])).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters`
    );
  });
});

describe("operation coverage: database and data connection actions", () => {
  test("principal actions post to their sub-resources with the principal body", async () => {
    const principal = { name: "a@example.test", role: "Admin", type: "User" };
    const { fetch, calls } = mockFetch((call) =>
      call === 2 ? json({ value: [{ value: [principal] }] }) : json({ value: [principal] })
    );
    const client = new KustoClient({ fetch });
    await expect(client.call("Databases_AddPrincipals", { ...DB_SCOPE, body: { value: [principal] } })).resolves.toEqual({
      value: [principal],
    });
    await expect(client.call("Databases_ListPrincipals", DB_SCOPE)).resolves.toEqual({
      value: [{ value: [principal] }],
    });
    await expect(
      client.call("Databases_RemovePrincipals", { ...DB_SCOPE, body: { value: [principal] } })
    ).resolves.toEqual({ value: [principal] });
    const base = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}/databases/${DATABASE}`;
    expect(calls.map((call) => `${call.method} ${pathnameOf(call)}`)).toEqual([
      `POST ${base}/addPrincipals`,
      `POST ${base}/listPrincipals`,
      `POST ${base}/removePrincipals`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ value: [principal] });
  });

  test("data connection validation and name availability post to the database", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call === 1 ? json({ value: [{ errorMessage: "bad kind" }] }) : json({ nameAvailable: false, reason: "AlreadyExists" })
    );
    const client = new KustoClient({ fetch });
    await expect(
      client.call("DataConnections_dataConnectionValidation", {
        ...DB_SCOPE,
        body: { dataConnectionName: "conn1", properties: { kind: "EventHub" } },
      })
    ).resolves.toEqual({ value: [{ errorMessage: "bad kind" }] });
    await expect(
      client.call("DataConnections_CheckNameAvailability", {
        ...DB_SCOPE,
        body: { name: "conn1", type: "Microsoft.Kusto/clusters/databases/dataConnections" },
      })
    ).resolves.toEqual({ nameAvailable: false, reason: "AlreadyExists" });
    expect(calls.map((call) => `${call.method} ${pathnameOf(call)}`)).toEqual([
      `POST /subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}/databases/${DATABASE}/dataConnectionValidation`,
      `POST /subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}/databases/${DATABASE}/checkNameAvailability`,
    ]);
  });

  test("DataConnections_ListByDatabase and Databases_CheckNameAvailability resolve their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KustoClient({ fetch });
    await client.call("DataConnections_ListByDatabase", DB_SCOPE);
    await client.call("Databases_CheckNameAvailability", { ...CLUSTER_SCOPE, body: { name: DATABASE, type: "db" } });
    const clusterBase = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}`;
    expect(calls.map((call) => `${call.method} ${pathnameOf(call)}`)).toEqual([
      `GET ${clusterBase}/databases/${DATABASE}/dataConnections`,
      `POST ${clusterBase}/checkNameAvailability`,
    ]);
  });

  test("Databases_CreateOrUpdate and data connection delete keep their verbs", async () => {
    const { fetch, calls } = mockFetch((call) => (call === 3 ? new Response(null, { status: 204 }) : json({})));
    const client = new KustoClient({ fetch });
    await client.call("Databases_CreateOrUpdate", {
      ...CLUSTER_SCOPE,
      databaseName: DATABASE,
      body: { location: LOCATION },
    });
    await client.call("DataConnections_Get", { ...DB_SCOPE, dataConnectionName: "conn1" });
    await expect(
      client.call("DataConnections_Delete", { ...DB_SCOPE, dataConnectionName: "conn1" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
    expect(pathnameOf(calls[2])).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}/databases/${DATABASE}/dataConnections/conn1`
    );
  });
});

describe("operation coverage: MCP schemas for optional parameters", () => {
  test("body is optional for write operations and rejected for GET", () => {
    const tools = createMcpTools(new KustoClient({ fetch: mockFetch().fetch }));
    const createCluster = tools.find((tool) => tool.name === "clusters_create_or_update");
    const listCluster = tools.find((tool) => tool.name === "clusters_list");
    if (!createCluster || !listCluster) {
      throw new Error("expected tools missing");
    }
    expect(
      createCluster.inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        clusterName: CLUSTER,
        body: { location: LOCATION },
      }).success
    ).toBe(true);
    expect(
      createCluster.inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        clusterName: CLUSTER,
      }).success
    ).toBe(true);
    expect(listCluster.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, body: { value: 1 } }).success).toBe(false);
  });

  test("location is a required bounded identifier for the availability check", () => {
    const tools = createMcpTools(new KustoClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "clusters_check_name_availability");
    if (!tool) {
      throw new Error("clusters_check_name_availability tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, location: LOCATION }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, location: "../etc" }).success).toBe(false);
  });

  test("an oversized body is rejected before dispatch", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new KustoClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "databases_update");
    if (!tool) {
      throw new Error("databases_update tool missing");
    }
    const oversized: Record<string, number> = {};
    for (let index = 0; index < 80; index += 1) {
      oversized[`key${index}`] = index;
    }
    const result = await tool.handler({ ...DB_SCOPE, body: oversized });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
