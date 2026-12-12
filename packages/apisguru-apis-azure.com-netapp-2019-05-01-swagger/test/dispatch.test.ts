import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

interface Recorded {
  url: string;
  method: string;
}

function mockFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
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

const SUB = "00000000-0000-0000-0000-000000000000";

describe("table-driven dispatch", () => {
  test("every manifest operation is installed as a callable method", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    const names = [
      "operationsList",
      "checkFilePathAvailability",
      "checkNameAvailability",
      "accountsList",
      "accountsCreateOrUpdate",
      "accountsGet",
      "accountsDelete",
      "accountsUpdate",
      "poolsList",
      "poolsCreateOrUpdate",
      "poolsGet",
      "poolsDelete",
      "poolsUpdate",
      "volumesList",
      "volumesCreateOrUpdate",
      "volumesGet",
      "volumesDelete",
      "volumesUpdate",
      "mountTargetsList",
      "snapshotsList",
      "snapshotsCreate",
      "snapshotsGet",
      "snapshotsDelete",
      "snapshotsUpdate",
    ];
    const record = client as unknown as Record<string, unknown>;
    for (const name of names) {
      expect(typeof record[name]).toBe("function");
    }
  });

  test("a missing path parameter rejects before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const incomplete = { resourceGroupName: "rg" } as unknown as { accountName: string; resourceGroupName: string };
    await expect(client.accountsGet(incomplete)).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
  });

  test("per-call apiVersion overrides the client default and empty query values are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, apiVersion: "2019-05-01" });
    await client.operationsList({ apiVersion: "2020-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
    const url = client.buildUrl("/providers/Microsoft.NetApp/operations", {
      "api-version": undefined,
      empty: "",
      kept: "yes",
    });
    expect(url.searchParams.has("api-version")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.get("kept")).toBe("yes");
  });

  test("explicit subscriptionId in the call scope wins over the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.accountsGet({ accountName: "acc", resourceGroupName: "rg", subscriptionId: "other-sub" });
    expect(new URL(calls[0]?.url ?? "").pathname.startsWith("/subscriptions/other-sub/")).toBe(true);
  });
});
