import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

const SUB = "51766542-3ed7-4a72-a187-0c8ab644ddab";
const RG = "mygroup";
const MEMBER = "contosemember1";
const NODE = "txnode2";

interface Recorded {
  url: URL;
  method: string;
  body: string | null;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("endpoint coverage", () => {
  test("every SDK endpoint is unique and fully described", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(21);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("locationsListConsortiums posts to the location-scoped path", async () => {
    const { fetch, calls } = recorder();
    await new OrchidClient({ fetch }).locationsListConsortiums(SUB, "southeastasia");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Blockchain/locations/southeastasia/listConsortiums`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("blockchainMembersUpdate sends a PATCH with the update body", async () => {
    const { fetch, calls } = recorder();
    await new OrchidClient({ fetch }).blockchainMembersUpdate(SUB, RG, MEMBER, { tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { env: "prod" } });
  });

  test("blockchainMembersListConsortiumMembers and regenerateApiKeys hit member sub-paths", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.blockchainMembersListConsortiumMembers(SUB, RG, MEMBER);
    await client.blockchainMembersRegenerateApiKeys(SUB, RG, MEMBER, { keyName: "key1" });
    expect(calls[0]?.url.pathname.endsWith("/blockchainMembers/contosemember1/consortiumMembers")).toBe(true);
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.url.pathname.endsWith("/blockchainMembers/contosemember1/regenerateApiKeys")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "null")).toEqual({ keyName: "key1" });
  });

  test("transaction node get, update and regenerate hit the node paths", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.transactionNodesList(SUB, RG, MEMBER);
    await client.transactionNodesGet(SUB, RG, MEMBER, NODE);
    await client.transactionNodesUpdate(SUB, RG, MEMBER, NODE, { properties: { password: "p" } });
    await client.transactionNodesRegenerateApiKeys(SUB, RG, MEMBER, NODE, { keyName: "key2" });
    expect(calls[0]?.url.pathname.endsWith("/transactionNodes")).toBe(true);
    expect(calls[1]?.url.pathname.endsWith(`/transactionNodes/${NODE}`)).toBe(true);
    expect(calls[2]?.method).toBe("PATCH");
    expect(calls[3]?.url.pathname.endsWith(`/transactionNodes/${NODE}/regenerateApiKeys`)).toBe(true);
  });

  test("path parameters keep plain segments and empty values are refused", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.blockchainMembersGet(SUB, RG, "member-one_1");
    expect(calls[0]?.url.pathname.endsWith("/blockchainMembers/member-one_1")).toBe(true);
    await expect(client.blockchainMembersGet(SUB, RG, "")).rejects.toThrow("Missing path parameter");
    await expect(client.transactionNodesGet(SUB, RG, MEMBER, "a b")).rejects.toThrow(
      "Invalid path parameter: transactionNodeName"
    );
  });
});
