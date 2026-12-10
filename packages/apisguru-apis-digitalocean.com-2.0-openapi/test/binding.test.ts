import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type Api, type CallArgs } from "../src/client";

type Assert<T extends true> = T;

/** Any `Api` member that is not a generic operation method. */
type NonCallable = {
  [K in keyof Api]: Api[K] extends <T = unknown>(args?: CallArgs) => Promise<T> ? never : K;
}[keyof Api];

type _EveryApiMemberIsCallable = Assert<[NonCallable] extends [never] ? true : false>;

/** Representative operation ids that must be part of the typed surface. */
type _SampleIdsExist = Assert<
  "account_get" | "droplets_get" | "vpcs_get" | "tags_create" | "kubernetes_delete_node" extends keyof Api
    ? true
    : false
>;

/** The concrete client must satisfy the whole typed surface. */
const typedSurface: Api = new OrchidClient({ fetch: async () => new Response("{}") });

describe("operation binding", () => {
  test("every manifest operation id is bound to a callable method", () => {
    const methods = typedSurface as unknown as Record<string, unknown>;
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof methods[entry.operationId]).toBe("function");
    }
    expect(SDK_ENDPOINTS).toHaveLength(290);
  });

  test("bound methods dispatch to their documented method and path", async () => {
    const seen: string[] = [];
    const client = new OrchidClient({
      fetch: async (input, init) => {
        const url = input instanceof URL ? input : new URL(String(input));
        seen.push(`${init?.method ?? "GET"} ${url.pathname}`);
        return new Response("{}");
      },
    });
    await client.vpcs_get({ path: { vpc_id: "abc" } });
    await client.tags_create({ body: { name: "prod" } });
    await client.droplets_list_neighborsIds();
    expect(seen).toEqual(["GET /v2/vpcs/abc", "POST /v2/tags", "GET /v2/reports/droplet_neighbors_ids"]);
  });
});
