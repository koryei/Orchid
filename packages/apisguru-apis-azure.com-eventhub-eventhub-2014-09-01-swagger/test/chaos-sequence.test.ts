import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient } from "../src/client";
import { NAMESPACE, NAMESPACE_RESOURCE, RESOURCE_GROUP, SUB_ID } from "./fixtures";

const NS_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE } as const;
const NS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}`;

describe("chaos: stateful mock sequencing", () => {
  test("mock observes the exact method and path sequence across mixed outcomes", async () => {
    const seen: { method: string; path: string }[] = [];
    let hits = 0;
    const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      hits += 1;
      seen.push({
        method: init?.method ?? "GET",
        path: new URL(input instanceof Request ? input.url : String(input)).pathname,
      });
      if (hits === 1) return new Response(JSON.stringify({ code: "Busy" }), { status: 503 });
      if (hits === 3) return new Response(null, { status: 204 });
      if (hits === 4) return new Response(JSON.stringify({ code: "Busy" }), { status: 503 });
      return new Response(JSON.stringify(NAMESPACE_RESOURCE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 3, baseDelayMs: 1 });
    await client.getNamespace(NS_PARAMS);
    await client.updateNamespace(NS_PARAMS, { tags: { env: "chaos" } });
    await client.deleteNamespace(NS_PARAMS);
    expect(seen.map((entry) => entry.method)).toEqual(["GET", "GET", "PATCH", "DELETE", "DELETE"]);
    expect(seen.every((entry) => entry.path === NS_PATH)).toBe(true);
  });

  test("retries stop as soon as the caller aborts between attempts", async () => {
    let hits = 0;
    const controller = new AbortController();
    const fetchImpl = async (): Promise<Response> => {
      hits += 1;
      controller.abort();
      return new Response(JSON.stringify({ code: "Unavailable" }), { status: 503 });
    };
    const client = createClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 5, baseDelayMs: 1 });
    const error = await client.getNamespace(NS_PARAMS, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(hits).toBe(1);
  });
});
