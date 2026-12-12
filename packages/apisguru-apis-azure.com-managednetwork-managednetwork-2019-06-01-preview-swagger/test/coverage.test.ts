import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  type FetchLike,
  type ManagedNetwork,
  type ManagedNetworkParams,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

const NETWORK_PARAMS: ManagedNetworkParams = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  managedNetworkName: "mn",
};

const NETWORK: ManagedNetwork = { id: "/mn", location: "eastus", name: "mn" };

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("endpoint coverage", () => {
  test("managedNetworkGroupsListByManagedNetwork pages the nested group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "n" }));
    const client = createClient({ fetch });
    const result = await client.managedNetworkGroupsListByManagedNetwork({
      ...NETWORK_PARAMS,
      top: 20,
      skiptoken: "s1",
    });
    expect(result.nextLink).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn/managedNetworkGroups"
    );
    expect(url.searchParams.get("$top")).toBe("20");
    expect(url.searchParams.get("$skiptoken")).toBe("s1");
  });

  test("peering policy create, update and delete use PUT and DELETE on the peering path", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ id: "p1" })
    );
    const client = new OrchidClient({ fetch });
    const params = { ...NETWORK_PARAMS, managedNetworkPeeringPolicyName: "p1" };
    await client.managedNetworkPeeringPoliciesCreateOrUpdate(params, {
      properties: { type: "MeshTopology" },
    });
    await client.managedNetworkPeeringPoliciesDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/managedNetworkPeeringPolicies/p1")).toBe(
      true
    );
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      properties: { type: "MeshTopology" },
    });
  });

  test("scope assignment create or update sends the body verbatim", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a1" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { assignedManagedNetwork: "/mn" } };
    await client.scopeAssignmentsCreateOrUpdate(
      { scope: "subscriptions/sub", scopeAssignmentName: "a1" },
      body
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ManagedNetwork/scopeAssignments/a1"
    );
  });

  test("an explicit apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, apiVersion: "2019-06-01" });
    await client.operationsList({ apiVersion: "2020-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("empty paging values are omitted from the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.managedNetworksListBySubscription({ subscriptionId: "sub", skiptoken: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.has("$skiptoken")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("a successful empty body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    expect(await client.managedNetworksDelete(NETWORK_PARAMS)).toBeUndefined();
  });

  test("502 is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json(NETWORK)
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.managedNetworksGet(NETWORK_PARAMS)).resolves.toEqual(NETWORK);
    expect(calls).toHaveLength(2);
  });

  test("a per-attempt timeout aborts a hanging request", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("timeout");
  });

  test("network failures are retried before being surfaced", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });
});

describe("MCP coverage", () => {
  test("scope_assignments_create_or_update forwards scope, name and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a1" }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "scope_assignments_create_or_update");
    if (!tool) {
      throw new Error("scope_assignments_create_or_update tool missing");
    }
    const result = await tool.handler({
      scope: "subscriptions/sub",
      scopeAssignmentName: "a1",
      body: { properties: { assignedManagedNetwork: "/mn" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      properties: { assignedManagedNetwork: "/mn" },
    });
  });

  test("managed_networks_delete tool deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("managed_networks_delete", NETWORK_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("list tools reject an out-of-range page size", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("managed_networks_list_by_subscription", {
      subscriptionId: "sub",
      top: 50,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
