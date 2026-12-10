import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PersonalizeRuntimeApiError,
  PersonalizeRuntimeClient,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://personalize-runtime.us-east-1.amazonaws.com";
const CAMPAIGN_ARN = "arn:aws:personalize:us-east-1:123456789012:campaign/my-campaign";

describe("origin locking", () => {
  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/recommendations")).toBe(`${BASE}/recommendations`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("PersonalizeRuntimeClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/recommendations")).toBe(`${BASE}/recommendations`);
    expect(new PersonalizeRuntimeClient({ region: "eu-west-1" }).buildUrl("/personalize-ranking")).toBe(
      "https://personalize-runtime.eu-west-1.amazonaws.com/personalize-ranking"
    );
  });

  test("getPersonalizedRanking POSTs the JSON body to /personalize-ranking", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        personalizedRanking: [{ itemId: "a", score: 0.9 }],
        recommendationId: "rec-1",
      })
    );
    const client = new PersonalizeRuntimeClient({ fetch, headers: { "X-Amz-Date": "20180522T000000Z" } });

    const res = await client.getPersonalizedRanking({
      campaignArn: CAMPAIGN_ARN,
      inputList: ["a", "b"],
      userId: "user-1",
    });

    expect(res.personalizedRanking?.[0]?.itemId).toBe("a");
    expect(res.recommendationId).toBe("rec-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/personalize-ranking`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20180522T000000Z");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.campaignArn).toBe(CAMPAIGN_ARN);
    expect(sent.inputList).toEqual(["a", "b"]);
    expect(sent.userId).toBe("user-1");
  });

  test("getRecommendations forwards filters, promotions and recommender ARN", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ itemList: [{ itemId: "x", score: 1.5, promotionName: "promo" }], recommendationId: "r2" })
    );
    const client = new PersonalizeRuntimeClient({ fetch });

    const res = await client.getRecommendations({
      campaignArn: CAMPAIGN_ARN,
      userId: "user-1",
      numResults: 10,
      filterArn: CAMPAIGN_ARN,
      filterValues: { parameterName: "value1" },
      promotions: [{ name: "promo", percentPromotedItems: 50 }],
    });

    expect(res.itemList?.[0]?.promotionName).toBe("promo");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/recommendations`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.numResults).toBe(10);
    expect(sent.filterValues).toEqual({ parameterName: "value1" });
    expect(sent.promotions).toEqual([{ name: "promo", percentPromotedItems: 50 }]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ itemList: [] });
    });
    const client = new PersonalizeRuntimeClient({ fetch, maxRetries: 2 });

    const res = await client.getRecommendations({ userId: "u" });

    expect(res.itemList).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws PersonalizeRuntimeApiError with the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing campaign" }, 400)
    );
    const client = new PersonalizeRuntimeClient({ fetch });

    let caught: unknown;
    try {
      await client.getPersonalizedRanking({
        campaignArn: CAMPAIGN_ARN,
        inputList: ["a"],
        userId: "u",
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PersonalizeRuntimeApiError);
    const apiError = caught as PersonalizeRuntimeApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("missing campaign");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PersonalizeRuntimeClient({ fetch, maxRetries: 1 });

    await expect(client.getRecommendations({ userId: "u" })).rejects.toBeInstanceOf(
      PersonalizeRuntimeApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PersonalizeRuntimeClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.getRecommendations({ userId: "u" })).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the two unique operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(2);
    expect(keys).toEqual(new Set(["POST /personalize-ranking", "POST /recommendations"]));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("GetPersonalizedRanking")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetPersonalizedRanking")?.inputSchema.safeParse({
        campaignArn: CAMPAIGN_ARN,
        inputList: ["a"],
        userId: "u",
      }).success
    ).toBe(true);
    expect(
      findTool("GetPersonalizedRanking")?.inputSchema.safeParse({
        campaignArn: "nope",
        inputList: ["a"],
        userId: "u",
      }).success
    ).toBe(false);
    expect(findTool("GetRecommendations")?.inputSchema.safeParse({}).success).toBe(true);
    expect(
      findTool("GetRecommendations")?.inputSchema.safeParse({
        numResults: -1,
      }).success
    ).toBe(false);
    expect(
      findTool("GetRecommendations")?.inputSchema.safeParse({
        promotions: [
          { name: "p1", percentPromotedItems: 10 },
          { name: "p2", percentPromotedItems: 20 },
        ],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ personalizedRanking: [{ itemId: "a" }] }));
    const client = new PersonalizeRuntimeClient({ fetch });

    const res = await callTool(
      "GetPersonalizedRanking",
      { campaignArn: CAMPAIGN_ARN, inputList: ["a", "b"], userId: "u" },
      client
    );

    expect((res as { personalizedRanking?: unknown[] }).personalizedRanking).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/personalize-ranking`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PersonalizeRuntimeClient({ fetch });

    await expect(callTool("GetPersonalizedRanking", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool runs the recommendations tool end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemList: [{ itemId: "z" }] }));
    const client = new PersonalizeRuntimeClient({ fetch });

    const res = await callTool("GetRecommendations", { userId: "u", numResults: 5 }, client);

    expect((res as { itemList?: unknown[] }).itemList).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/recommendations`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ userId: "u", numResults: 5 });
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
