import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PricingApiError,
  PricingClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://api.pricing.us-east-1.amazonaws.com";
const PRICE_LIST_ARN = "arn:aws:pricing:::price-list/us-east-1/AmazonEC2/json";

describe("PricingClient", () => {
  test("defaults to the documented base URL and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/DescribeServices")).toBe(`${BASE}/DescribeServices`);
    expect(
      new PricingClient({ baseUrl: "https://api.pricing.eu-west-1.amazonaws.com/" }).buildUrl("/")
    ).toBe("https://api.pricing.eu-west-1.amazonaws.com/");
  });

  test("describeServices POSTs JSON with the X-Amz-Target header and paginates", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Services: [{ ServiceCode: "AmazonEC2", AttributeNames: ["volumeType"] }],
        FormatVersion: "aws_v1",
        NextToken: "t2",
      })
    );
    const client = new PricingClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 sig" },
    });

    const res = await client.describeServices({
      ServiceCode: "AmazonEC2",
      FormatVersion: "aws_v1",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(res.Services?.[0]?.ServiceCode).toBe("AmazonEC2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=AWSPriceListService.DescribeServices`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSPriceListService.DescribeServices");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ServiceCode).toBe("AmazonEC2");
  });

  test("getAttributeValues returns attribute values for a service attribute", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AttributeValues: [{ Value: "Provisioned IOPS" }], NextToken: "n1" })
    );
    const client = new PricingClient({ fetch });

    const res = await client.getAttributeValues({
      ServiceCode: "AmazonEC2",
      AttributeName: "volumeType",
    });

    expect(res.AttributeValues?.[0]?.Value).toBe("Provisioned IOPS");
    expect(res.NextToken).toBe("n1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWSPriceListService.GetAttributeValues`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("AWSPriceListService.GetAttributeValues");
  });

  test("getPriceListFileUrl sends the ARN and format and returns the URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Url: "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/index.json" })
    );
    const client = new PricingClient({ fetch });

    const res = await client.getPriceListFileUrl({
      PriceListArn: PRICE_LIST_ARN,
      FileFormat: "json",
    });

    expect(res.Url).toContain("AmazonEC2");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("AWSPriceListService.GetPriceListFileUrl");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.PriceListArn).toBe(PRICE_LIST_ARN);
    expect(sent.FileFormat).toBe("json");
  });

  test("getProducts forwards filters and page size", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FormatVersion: "aws_v1", PriceList: ["{\"sku\":\"ABC\"}"], NextToken: "p2" })
    );
    const client = new PricingClient({ fetch });

    const res = await client.getProducts({
      ServiceCode: "AmazonEC2",
      Filters: [{ Type: "TERM_MATCH", Field: "volumeType", Value: "Provisioned IOPS" }],
      MaxResults: 10,
    });

    expect(res.PriceList?.[0]).toContain("ABC");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=10#X-Amz-Target=AWSPriceListService.GetProducts`
    );
    const sent = JSON.parse(call.body ?? "{}") as { Filters?: Array<{ Field?: string }> };
    expect(sent.Filters?.[0]?.Field).toBe("volumeType");
  });

  test("listPriceLists round-trips price list references", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        PriceLists: [
          {
            PriceListArn: PRICE_LIST_ARN,
            RegionCode: "us-east-1",
            CurrencyCode: "USD",
            FileFormats: ["json", "csv"],
          },
        ],
      })
    );
    const client = new PricingClient({ fetch });

    const res = await client.listPriceLists({
      ServiceCode: "AmazonEC2",
      EffectiveDate: "2024-01-01T00:00:00Z",
      CurrencyCode: "USD",
      RegionCode: "us-east-1",
    });

    expect(res.PriceLists?.[0]?.CurrencyCode).toBe("USD");
    expect(res.PriceLists?.[0]?.FileFormats).toEqual(["json", "csv"]);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "AWSPriceListService.ListPriceLists"
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/DescribeServices", { a: undefined })).toBe("/DescribeServices");
    expect(appendQuery("/DescribeServices", { a: "1" })).toBe("/DescribeServices?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/#target", { a: "1" })).toBe("/?a=1#target");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Services: [{ ServiceCode: "AmazonEC2" }] });
    });
    const client = new PricingClient({ fetch, maxRetries: 2 });

    const res = await client.describeServices({});

    expect(res.Services?.[0]?.ServiceCode).toBe("AmazonEC2");
    expect(calls).toHaveLength(2);
  });

  test("throws PricingApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new PricingClient({ fetch });

    let caught: unknown;
    try {
      await client.listPriceLists({
        ServiceCode: "AmazonEC2",
        EffectiveDate: "2024-01-01T00:00:00Z",
        CurrencyCode: "USD",
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PricingApiError);
    const apiError = caught as PricingApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PricingClient({ fetch, maxRetries: 1 });

    await expect(
      client.getPriceListFileUrl({ PriceListArn: PRICE_LIST_ARN, FileFormat: "json" })
    ).rejects.toBeInstanceOf(PricingApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PricingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getProducts({ ServiceCode: "AmazonEC2" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PricingClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.getAttributeValues({ ServiceCode: "AmazonEC2", AttributeName: "volumeType" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/DescribeServices")).toBe(`${BASE}/DescribeServices`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(`${url.pathname}${url.hash}`).toBe(endpoint.path);
      expect(url.search).toBe("");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 5 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(5);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSPriceListService.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetProducts")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetProducts")?.inputSchema.safeParse({ ServiceCode: "AmazonEC2" }).success
    ).toBe(true);
    expect(
      findTool("GetProducts")?.inputSchema.safeParse({ ServiceCode: "AmazonEC2", MaxResults: 500 })
        .success
    ).toBe(false);
    expect(
      findTool("GetProducts")?.inputSchema.safeParse({
        ServiceCode: "AmazonEC2",
        Filters: [{ Type: "WRONG_MATCH", Field: "a", Value: "b" }],
      }).success
    ).toBe(false);
    expect(
      findTool("ListPriceLists")?.inputSchema.safeParse({
        ServiceCode: "AmazonEC2",
        EffectiveDate: "2024-01-01T00:00:00Z",
        CurrencyCode: "usd",
      }).success
    ).toBe(false);
    expect(
      findTool("GetPriceListFileUrl")?.inputSchema.safeParse({
        PriceListArn: "not-an-arn",
        FileFormat: "json",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AttributeValues: [{ Value: "Throughput Optimized HDD" }] })
    );
    const client = new PricingClient({ fetch });

    const res = await callTool(
      "GetAttributeValues",
      { ServiceCode: "AmazonEC2", AttributeName: "volumeType" },
      client
    );

    const values = (res as { AttributeValues?: Array<{ Value?: string }> }).AttributeValues;
    expect(values?.[0]?.Value).toBe("Throughput Optimized HDD");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSPriceListService.GetAttributeValues`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PricingClient({ fetch });

    await expect(callTool("DescribeServices", { MaxResults: 0 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
