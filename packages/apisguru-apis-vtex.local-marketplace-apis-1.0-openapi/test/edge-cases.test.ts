/**
 * Edge cases taken straight from the OpenAPI document: the notification
 * endpoints answer 202 with no body, several operations have odd query
 * parameters (`an`, `sc`, `group`, `isActive`), and some bodies are arrays
 * that may legitimately be empty.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ChaosServer } from "./chaos-server";

const client = (server: ChaosServer): OrchidClient =>
  new OrchidClient({ fetch: server.fetch, accountName: "acme", baseDelayMs: 1 });

describe("spec edge cases: notifications", () => {
  test("a 202 with no body resolves to undefined for both notifications", async () => {
    const server = new ChaosServer()
      .always("POST", "/api/notificator/{id}/changenotification/{id}/inventory", { status: 202 })
      .always("POST", "/api/notificator/{id}/changenotification/{id}/price", { status: 202 });
    const sdk = client(server);
    await expect(sdk.notifyInventoryChange({ sellerId: "s1", skuId: "9" })).resolves.toBeUndefined();
    await expect(sdk.notifyPriceChange({ sellerId: "s1", skuId: "9" })).resolves.toBeUndefined();
    expect(server.requests[0]?.url.pathname).toBe("/api/notificator/s1/changenotification/9/inventory");
    expect(server.requests[1]?.url.pathname).toBe("/api/notificator/s1/changenotification/9/price");
  });

  test("notifications send no body but do send the tenant params", async () => {
    const server = new ChaosServer().always("POST", "/api/notificator/{id}/changenotification/{id}/price", {
      status: 202,
    });
    await client(server).notifyPriceChange({ sellerId: "s1", skuId: "9", accountName: "other" });
    const request = server.requests[0];
    expect(request?.body).toBeUndefined();
    expect(request?.url.searchParams.get("accountName")).toBe("other");
    expect(request?.url.searchParams.get("environment")).toBe("vtexcommercestable");
  });
});

describe("spec edge cases: query parameters", () => {
  test("listSellers forwards group, sc, sellerType and booleans", async () => {
    const server = new ChaosServer().always("GET", "/api/seller-register/pvt/sellers", { status: 200, body: [] });
    await client(server).listSellers({ group: "long tail", sc: "1", sellerType: 2, isVtex: false, from: 0, to: 100 });
    const params = server.requests[0]?.url.searchParams;
    expect(params?.get("group")).toBe("long tail");
    expect(params?.get("sc")).toBe("1");
    expect(params?.get("sellerType")).toBe("2");
    expect(params?.get("isVtex")).toBe("false");
    expect(params?.get("from")).toBe("0");
    expect(params?.get("to")).toBe("100");
  });

  test("getSeller forwards sc and createSellerFromSellerLead sends isActive", async () => {
    const server = new ChaosServer()
      .always("GET", "/api/seller-register/pvt/sellers/{sellerId}", { status: 200, body: {} })
      .always("PUT", "/api/seller-register/pvt/seller-leads/{sellerLeadId}/seller", { status: 200, body: {} });
    const sdk = client(server);
    await sdk.createSellerFromSellerLead({ sellerLeadId: "lead-1" });
    await sdk.getSeller({ sellerId: "s1", sc: "3" });
    await sdk.createSellerFromSellerLead({ sellerLeadId: "lead-2", isActive: true });
    expect(server.requests[0]?.url.searchParams.get("isActive")).toBe("false");
    expect(server.requests[1]?.url.searchParams.get("sc")).toBe("3");
    expect(server.requests[2]?.url.searchParams.get("isActive")).toBe("true");
  });

  test("the sales channel mapping sends an=accountName", async () => {
    const server = new ChaosServer().always(
      "GET",
      "/api/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping",
      { status: 200, body: [{ marketplaceSalesChannel: 1, sellerChannel: "GCB" }] }
    );
    const mapping = await client(server).getSalesChannelMapping({ sellerId: "s1" });
    expect(mapping).toHaveLength(1);
    expect(server.requests[0]?.url.searchParams.get("an")).toBe("acme");
  });

  test("an empty or undefined query value is dropped, zero is kept", async () => {
    const server = new ChaosServer().always("GET", "/api/offer-manager/pvt/offers", { status: 200, body: [] });
    await client(server).listMatchedOffers({ rows: 0, start: undefined, sort: "", fq: "skuId:1" });
    const params = server.requests[0]?.url.searchParams;
    expect(params?.get("rows")).toBe("0");
    expect(params?.has("start")).toBe(false);
    expect(params?.has("sort")).toBe(false);
    expect(params?.get("fq")).toBe("skuId:1");
  });

  test("a query key that is not an HTTP token is refused", () => {
    const sdk = new OrchidClient();
    expect(() => sdk.buildUrl("/seller-register/pvt/sellers", {}, { "bad key": "1" })).toThrow("Invalid header name");
  });

  test("a CRLF in a query value is refused", () => {
    const sdk = new OrchidClient();
    expect(() => sdk.buildUrl("/seller-register/pvt/sellers", {}, { keyword: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("spec edge cases: bodies and responses", () => {
  test("an empty PATCH array is still sent as a JSON array", async () => {
    const server = new ChaosServer().always("PATCH", "/api/seller-register/pvt/sellers/{sellerId}", {
      status: 200,
      body: {},
    });
    await client(server).updateSeller({ sellerId: "s1" }, []);
    expect(server.requests[0]?.body).toBe("[]");
    expect(server.requests[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("resendSellerLeadInvite forwards the status body", async () => {
    const server = new ChaosServer().always("PUT", "/api/seller-register/pvt/seller-leads/{sellerLeadId}/status", {
      status: 200,
      body: {},
    });
    await client(server).resendSellerLeadInvite({ sellerLeadId: "lead-1" }, { status: "invited" });
    expect(JSON.parse(server.requests[0]?.body ?? "{}")).toEqual({ status: "invited" });
  });

  test("a DELETE answering 200 with a body returns that body", async () => {
    const server = new ChaosServer().always("DELETE", "/api/seller-register/pvt/sellers/{id}/commissions/{id}", {
      status: 200,
      body: { removed: true },
    });
    await expect(client(server).removeSellerCommission({ sellerId: "s1", categoryId: "6" })).resolves.toEqual({
      removed: true,
    });
  });

  test("the offers list keeps its array shape and nested fields", async () => {
    const offers = [
      {
        ProductId: "941947",
        ProductName: "Product",
        CategoryId: 1563,
        BrandId: 2004291,
        LastModified: "2021-05-06T21:37:24",
        Skus: [
          {
            SkuId: "1070268",
            EanId: null,
            RefId: null,
            Name: "Color: Black",
            NameComplete: "Product Color: Black",
            IsActive: true,
            Offers: [
              {
                SellerId: "1",
                SellerSkuId: "1070268",
                OffersPerSalesChannel: [
                  {
                    SaleChannel: 1,
                    Price: 1300,
                    ListPrice: 1200,
                    PriceWithoutDiscount: 1400,
                    AvailableQuantity: 30,
                  },
                ],
              },
            ],
          },
        ],
      },
    ];
    const server = new ChaosServer().always("GET", "/api/offer-manager/pvt/offers", { status: 200, body: offers });
    const result = await client(server).listMatchedOffers({ rows: 1 });
    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.Skus[0]?.Offers[0]?.OffersPerSalesChannel[0]?.AvailableQuantity).toBe(30);
  });

  test("a JSON array body is accepted for bulk commissions", async () => {
    const server = new ChaosServer().always(
      "PUT",
      "/api/seller-register/pvt/sellers/{id}/commissions/categories",
      { status: 200, body: {} }
    );
    await client(server).bulkUpsertSellerCommissions({ sellerId: "s1" }, [
      {
        categoryId: "6",
        categoryFullPath: "Appliances/Oven",
        productCommissionPercentage: 9.85,
        freightCommissionPercentage: 2.43,
      },
    ]);
    const sent = JSON.parse(server.requests[0]?.body ?? "[]") as { categoryFullPath: string }[];
    expect(sent[0]?.categoryFullPath).toBe("Appliances/Oven");
  });
});

describe("spec edge cases: MCP schemas", () => {
  test("offers list schema bounds rows to 1..50", async () => {
    const server = new ChaosServer().always("GET", "/api/offer-manager/pvt/offers", { status: 200, body: [] });
    const mcp = createMcpServer(client(server));
    expect((await mcp.callTool("get_matched_offers", { rows: 0 })).isError).toBe(true);
    expect((await mcp.callTool("get_matched_offers", { rows: 51 })).isError).toBe(true);
    expect((await mcp.callTool("get_matched_offers", { rows: 50 })).isError).toBeUndefined();
  });

  test("the seller lead status enum is enforced", async () => {
    const server = new ChaosServer();
    const mcp = createMcpServer(client(server));
    expect((await mcp.callTool("resend_seller_lead_invite", { sellerLeadId: "l1", status: "bogus" })).isError).toBe(
      true
    );
    expect(server.requests).toHaveLength(0);
  });

  test("a network failure is reported as a tool error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("socket hang up");
    };
    const mcp = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await mcp.callTool("list_sellers", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("socket hang up");
  });

  test("an ApiError keeps its status prefix in the tool text", async () => {
    const server = new ChaosServer().always("GET", "/api/seller-register/pvt/sellers/{sellerId}", {
      status: 404,
      body: { message: "not found" },
    });
    const result = await createMcpServer(client(server)).callTool("get_seller", { sellerId: "s1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
    expect(result.content[0]?.text).not.toContain("not found");
  });

  test("the MCP tool catalogue has no duplicate names", () => {
    const mcp = createMcpServer(new OrchidClient());
    const names = mcp.listTools().map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("a 503 exhausting retries surfaces as an ApiError tool result", async () => {
    const server = new ChaosServer().always("GET", "/api/seller-register/pvt/sellers/{sellerId}", { status: 503 });
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1, accountName: "acme" })
    );
    const result = await mcp.callTool("get_seller", { sellerId: "s1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.hits("GET", "/api/seller-register/pvt/sellers/{sellerId}")).toBe(2);
  });

  test("an unknown base URL scheme fails before any tool dispatch", async () => {
    const mcp = createMcpServer(
      new OrchidClient({ baseUrl: "ftp://files.test/api", fetch: async () => new Response("{}") })
    );
    const result = await mcp.callTool("list_sellers", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsupported protocol");
  });

  test("an ApiError is still an Error with a status property", () => {
    const error = new ApiError("HTTP 418", 418, { teapot: true });
    expect(error instanceof Error).toBe(true);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(418);
    expect(error.body).toEqual({ teapot: true });
  });
});

describe("spec edge cases: path encoding", () => {
  test("a slash inside a path parameter is percent-encoded, not a new segment", () => {
    const sdk = new OrchidClient();
    const url = sdk.buildUrl("/seller-register/pvt/sellers/{sellerId}", { sellerId: "seller/123" });
    expect(url.pathname).toBe("/api/seller-register/pvt/sellers/seller%2F123");
    expect(url.pathname.split("/")).toHaveLength(6);
  });

  test("unicode and spaces are encoded", () => {
    const sdk = new OrchidClient();
    const url = sdk.buildUrl("/seller-register/pvt/sellers/{sellerId}", { sellerId: "Loja São Paulo" });
    expect(url.pathname).toContain("Loja%20S%C3%A3o%20Paulo");
  });

  test("a numeric path parameter is stringified", () => {
    const sdk = new OrchidClient();
    const url = sdk.buildUrl("/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", {
      sellerId: "s1",
      categoryId: 6,
    });
    expect(url.pathname).toBe("/api/seller-register/pvt/sellers/s1/commissions/6");
  });

  test("a missing second path parameter is reported by name", () => {
    const sdk = new OrchidClient();
    expect(() =>
      sdk.buildUrl("/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}", { sellerId: "s1" })
    ).toThrow("Missing path parameter: categoryId");
  });
});
