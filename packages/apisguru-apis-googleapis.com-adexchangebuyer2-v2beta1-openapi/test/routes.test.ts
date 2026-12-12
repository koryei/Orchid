import { describe, expect, test } from "bun:test";
import {
  QUERY_GROUPS,
  buildRoutes,
  defineRows,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/routes";
import {
  backoffMs,
  encodePathValue,
  operationId,
  parseBody,
  pathNames,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/transport";
import { methodName } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/sdk-builders";

describe("route table", () => {
  test("expands named query groups", () => {
    const routes = buildRoutes(
      defineRows([
        ["GET", "/a/{id}", "a_get", "page"],
        ["POST", "/b", "b_create", "gq"],
        ["GET", "/c", "c_list"],
      ])
    );

    expect(routes[0]?.query).toContain("pageSize");
    expect(routes[0]?.query).toContain("pageToken");
    expect(routes[0]?.query).toContain("alt");
    expect(routes[1]?.query).toEqual(QUERY_GROUPS["gq"] ?? []);
    expect(routes[2]?.query).toEqual([]);
  });

  test("drops duplicate parameter names", () => {
    const routes = buildRoutes(defineRows([["GET", "/a", "a_get", "page,pageSize"]]));
    const query = routes[0]?.query ?? [];
    expect(query.filter((name) => name === "pageSize")).toHaveLength(1);
  });

  test("keeps rows and their literal tool names", () => {
    const rows = defineRows([["GET", "/x", "x_get"]] as const);
    expect(rows[0][2]).toBe("x_get");
  });
});

describe("transport helpers", () => {
  test("extracts path parameter names in order", () => {
    expect(pathNames("/v2beta1/{ownerName}/filterSets/{name}:get")).toEqual(["ownerName", "name"]);
    expect(pathNames("/v2beta1/accounts")).toEqual([]);
  });

  test("derives operation ids from path segments", () => {
    expect(operationId("GET", "/v2beta1/accounts/{accountId}/clients")).toBe(
      "adexchangebuyer2.accounts.clients.get"
    );
    expect(operationId("POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}:watch")).toBe(
      "adexchangebuyer2.accounts.creatives.post"
    );
    expect(operationId("GET", "/v2beta1/{name}")).toBe("adexchangebuyer2.root.get");
    expect(operationId("DELETE", "/v2beta1/accounts:batch")).toBe(
      "adexchangebuyer2.accounts.batch.delete"
    );
  });

  test("encodes path values segment by segment", () => {
    expect(encodePathValue("bidders/1/filterSets/a b")).toBe("bidders/1/filterSets/a%20b");
    expect(encodePathValue("a/b?c")).toBe("a/b%3Fc");
    expect(() => encodePathValue("a/../b")).toThrow(/Invalid path parameter segment/);
  });

  test("parses JSON bodies and keeps text", () => {
    expect(parseBody("")).toBeUndefined();
    expect(parseBody('{"a":1}')).toEqual({ a: 1 });
    expect(parseBody("<html>")).toBe("<html>");
  });

  test("bounds Retry-After and grows the base delay", () => {
    expect(backoffMs(0, 50, null)).toBe(50);
    expect(backoffMs(2, 50, null)).toBe(150);
    expect(backoffMs(0, 50, "1")).toBe(1000);
    expect(backoffMs(0, 50, "60")).toBe(2000);
    expect(backoffMs(0, 50, "not-a-number")).toBe(50);
  });
});

describe("method names", () => {
  test("camel-cases tool names", () => {
    expect(methodName("accounts_clients_list")).toBe("accountsClientsList");
    expect(methodName("buyers_filterSets_filteredBids_creatives_list")).toBe(
      "buyersFilterSetsFilteredBidsCreativesList"
    );
    expect(methodName("single")).toBe("single");
  });
});
