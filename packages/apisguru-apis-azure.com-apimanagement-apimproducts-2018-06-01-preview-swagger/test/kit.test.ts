import { describe, expect, test } from "bun:test";
import {
  OPERATIONS,
  ProductClient,
  SDK_ENDPOINTS,
  createClient,
  methodName,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { retryDelay } from "../src/http";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function recording(handler: (url: URL, method: string, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ url, method, headers: new Headers(init?.headers) });
    return handler(url, method, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SERVICE = { resourceGroupName: "rg1", serviceName: "apimService1" };
const BASE = { ...SERVICE, productId: "testproduct" };

describe("operation table", () => {
  test("one row per endpoint with a derived method name", () => {
    expect(OPERATIONS).toHaveLength(25);
    expect(OPERATIONS.map(([method, path]) => `${method} ${path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    expect(methodName("Product_ListByService")).toBe("productListByService");
    expect(methodName("Tag_GetEntityStateByProduct")).toBe("tagGetEntityStateByProduct");
    expect(methodName("ProductApi_CreateOrUpdate")).toBe("productApiCreateOrUpdate");
  });

  test("every row exposes a callable SDK method", () => {
    const client = createClient({ fetch: recording(() => json({})).fetch });
    const slots = client as unknown as Record<string, unknown>;
    for (const [, , operationId] of OPERATIONS) {
      expect(typeof slots[methodName(operationId)]).toBe("function");
    }
  });
});

describe("path templates", () => {
  test("fills known placeholders and keeps unknown ones", () => {
    const client = new ProductClient({ fetch: recording(() => json({})).fetch });
    expect(client.resolvePath("/a/{x}/b/{y}", { x: "1" })).toBe("/a/1/b/{y}");
    expect(client.resolvePath("/a/{x}", { x: "a b" })).toBe("/a/a%20b");
    expect(client.resolvePath("/static", {})).toBe("/static");
  });

  test("rejects a traversal payload while resolving", () => {
    const client = new ProductClient({ fetch: recording(() => json({})).fetch });
    expect(() => client.resolvePath("/a/{x}", { x: "../admin" })).toThrow("path traversal");
  });
});

describe("request assembly", () => {
  test("an explicit apiVersion replaces the default query", async () => {
    const { fetch, calls } = recording(() => json({ value: [] }));
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    await client.productListByService({ ...SERVICE, apiVersion: "2019-01-01" });
    expect(calls[0]?.url.searchParams.getAll("api-version")).toEqual(["2019-01-01"]);
  });

  test("subscriptionId comes from the client option", async () => {
    const { fetch, calls } = recording(() => json({}));
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    await client.productGet(BASE);
    expect(calls[0]?.url.pathname.startsWith("/subscriptions/subid/resourceGroups/rg1/")).toBe(true);
  });

  test("OData aliases are applied and empty values are dropped", async () => {
    const { fetch, calls } = recording(() => json({ value: [] }));
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    await client.productListByService({
      ...SERVICE,
      filter: "name eq 'x'",
      top: 3,
      skip: 0,
      tags: "",
    });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'x'");
    expect(params?.get("$top")).toBe("3");
    expect(params?.get("$skip")).toBe("0");
    expect(params?.has("tags")).toBe(false);
    expect(params?.has("filter")).toBe(false);
  });

  test("buildUrl only sets defined query values", () => {
    const client = new ProductClient({ fetch: recording(() => json({})).fetch });
    const url = client.buildUrl("/products", { top: 2, filter: undefined, tags: "" });
    expect(url.searchParams.get("top")).toBe("2");
    expect(url.searchParams.has("filter")).toBe(false);
    expect(url.searchParams.has("tags")).toBe(false);
  });

  test("ifMatch is only mandatory where the table flags it", async () => {
    const { fetch, calls } = recording(() => json({}));
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    await client.productApiDelete({ ...BASE, apiId: "echo-api" });
    expect(calls).toHaveLength(1);

    const strict = new ProductClient({
      fetch: recording(() => json({})).fetch,
      subscriptionId: "subid",
    });
    await expect(strict.productDelete(BASE)).rejects.toThrow("If-Match header is required");
  });

  test("a custom refreshOnStatus triggers one refresh for that status", async () => {
    let refreshes = 0;
    const { fetch, calls } = recording((_url, _method, call) =>
      call === 1 ? json({ error: { code: "Forbidden" } }, 403) : json({ value: [] })
    );
    const client = new ProductClient({
      fetch,
      subscriptionId: "subid",
      accessToken: "stale",
      refreshOnStatus: [403],
      refreshToken: () => {
        refreshes += 1;
        return "fresh";
      },
    });
    const page = await client.productListByService(SERVICE);
    expect(page.value).toEqual([]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer fresh");
    expect(calls[1]?.method).toBe("GET");
  });
});

describe("generated MCP schemas", () => {
  function schemaOf(toolName: string) {
    const tool = MCP_TOOLS.find((entry) => entry.name === toolName);
    if (tool === undefined) {
      throw new Error(`missing tool ${toolName}`);
    }
    return tool.inputSchema;
  }

  test("path parameters of each operation are required", () => {
    expect(schemaOf("product_get").safeParse(BASE).success).toBe(true);
    expect(
      schemaOf("product_get").safeParse({ resourceGroupName: "rg1", serviceName: "svc" }).success
    ).toBe(false);
    expect(schemaOf("tag_assign_to_product").safeParse({ ...BASE, tagId: "t1" }).success).toBe(true);
    expect(schemaOf("tag_assign_to_product").safeParse(BASE).success).toBe(false);
    expect(schemaOf("product_policy_get").safeParse({ ...BASE, policyId: "policy" }).success).toBe(
      true
    );
    expect(
      schemaOf("product_api_create_or_update").safeParse({ ...BASE, apiId: "echo" }).success
    ).toBe(true);
    expect(
      schemaOf("product_group_create_or_update").safeParse({ ...BASE, groupId: "g" }).success
    ).toBe(true);
  });

  test("optional query fields are accepted and unknown fields are rejected", () => {
    const list = schemaOf("product_list_by_service");
    expect(list.safeParse({ ...SERVICE, filter: "x", top: 1, skip: 0 }).success).toBe(true);
    expect(list.safeParse({ ...SERVICE, top: 0 }).success).toBe(false);
    expect(list.safeParse({ ...SERVICE, skip: -1 }).success).toBe(false);
    expect(list.safeParse(SERVICE).success).toBe(true);
  });
});

describe("retry helpers", () => {
  test("remain exported from the package", () => {
    expect(retryDelay(null, 1, 10)).toBe(20);
    expect(retryDelay("1", 0, 10)).toBe(1_000);
  });
});
