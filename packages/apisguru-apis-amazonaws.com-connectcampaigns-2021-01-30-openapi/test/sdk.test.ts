import { describe, expect, test } from "bun:test";
import {
  ConnectCampaignsApiError,
  ConnectCampaignsClient,
  DEFAULT_BASE_URL,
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

const BASE = "https://connect-campaigns.us-east-1.amazonaws.com";
const CAMPAIGN_ID = "campaign-abc123";
const INSTANCE_ID = "12345678-1234-1234-1234-123456789012";
const CAMPAIGN_ARN = "arn:aws:connect-campaigns:us-east-1:123456789012:campaign/campaign-abc123";

describe("ConnectCampaignsClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/campaigns")).toBe(`${BASE}/campaigns`);
    expect(new ConnectCampaignsClient({ region: "eu-west-1" }).buildUrl("/campaigns")).toBe(
      "https://connect-campaigns.eu-west-1.amazonaws.com/campaigns"
    );
  });

  test("createCampaign PUTs the JSON body to /campaigns", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: CAMPAIGN_ID, arn: CAMPAIGN_ARN }));
    const client = new ConnectCampaignsClient({ fetch, headers: { "X-Custom": "yes" } });

    const res = await client.createCampaign({
      connectInstanceId: INSTANCE_ID,
      dialerConfig: { progressiveDialerConfig: { bandwidthAllocation: 0.5 } },
      name: "evening-calls",
      outboundCallConfig: {
        connectContactFlowId: "flow-1",
        connectQueueId: "queue-1",
      },
    });

    expect(res.id).toBe(CAMPAIGN_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/campaigns`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Custom")).toBe("yes");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("evening-calls");
  });

  test("describeCampaign GETs the campaign path without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ campaign: { id: CAMPAIGN_ID } }));
    const client = new ConnectCampaignsClient({ fetch });

    const res = await client.describeCampaign(CAMPAIGN_ID);

    expect(res.campaign?.id).toBe(CAMPAIGN_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/campaigns/${CAMPAIGN_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("deleteCampaign escapes the identifier and tolerates an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ConnectCampaignsClient({ fetch });

    await client.deleteCampaign("campaign/with space");

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).pathname).toBe("/campaigns/campaign%2Fwith%20space");
  });

  test("untagResource repeats tagKeys in the query string keeping the fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ConnectCampaignsClient({ fetch });

    await client.untagResource(CAMPAIGN_ARN, ["team", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(CAMPAIGN_ARN)}?tagKeys=team&tagKeys=owner#tagKeys`
    );
  });

  test("listCampaigns forwards pagination into both query and body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ campaignSummaryList: [{ id: CAMPAIGN_ID }], nextToken: "t2" })
    );
    const client = new ConnectCampaignsClient({ fetch });

    const res = await client.listCampaigns({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.campaignSummaryList).toHaveLength(1);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("POST");
    expect(url.pathname).toBe("/campaigns-summary");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ maxResults: 10, nextToken: "t1" });
  });

  test("startInstanceOnboardingJob sends the encryption config to the onboarding path", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectInstanceOnboardingJobStatus: {} }));
    const client = new ConnectCampaignsClient({ fetch });

    await client.startInstanceOnboardingJob(INSTANCE_ID, {
      encryptionConfig: { enabled: true, encryptionType: "KMS", keyArn: "arn:aws:kms:key" },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/connect-instance/${INSTANCE_ID}/onboarding`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.encryptionConfig as JsonObject).enabled).toBe(true);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { team: "core" } });
    });
    const client = new ConnectCampaignsClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource(CAMPAIGN_ARN);

    expect(res.tags?.team).toBe("core");
    expect(calls).toHaveLength(2);
  });

  test("throws ConnectCampaignsApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new ConnectCampaignsClient({ fetch });

    let caught: unknown;
    try {
      await client.pauseCampaign(CAMPAIGN_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ConnectCampaignsApiError);
    const apiError = caught as ConnectCampaignsApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.operationId).toBe("PauseCampaign");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ConnectCampaignsClient({ fetch, maxRetries: 1 });

    await expect(client.stopCampaign(CAMPAIGN_ID)).rejects.toBeInstanceOf(
      ConnectCampaignsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConnectCampaignsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getCampaignState(CAMPAIGN_ID)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConnectCampaignsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.resumeCampaign(CAMPAIGN_ID)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/campaigns")).toBe(`${BASE}/campaigns`);
  });

  test("every endpoint path resolves against the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("appendQuery", () => {
  test("drops undefined values and preserves fragments", () => {
    expect(appendQuery("/campaigns", { a: undefined })).toBe("/campaigns");
    expect(appendQuery("/campaigns", { a: "1" })).toBe("/campaigns?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p#f", { a: ["1", "2"] })).toBe("/p?a=1&a=2#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 22 unique operations covering every spec method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(22);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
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
    expect(findTool("DeleteCampaign")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteCampaign")?.inputSchema.safeParse({ id: CAMPAIGN_ID }).success).toBe(
      true
    );
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ arn: "not-an-arn" }).success).toBe(
      false
    );
    expect(
      findTool("GetCampaignStateBatch")?.inputSchema.safeParse({ campaignIds: [] }).success
    ).toBe(false);
    expect(
      findTool("ListCampaigns")?.inputSchema.safeParse({ maxResults: 500 }).success
    ).toBe(false);
    expect(
      findTool("UpdateCampaignDialerConfig")?.inputSchema.safeParse({ id: CAMPAIGN_ID }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ state: "Running" }));
    const client = new ConnectCampaignsClient({ fetch });

    const res = await callTool("GetCampaignState", { id: CAMPAIGN_ID }, client);

    expect((res as { state?: string }).state).toBe("Running");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/campaigns/${CAMPAIGN_ID}/state`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConnectCampaignsClient({ fetch });

    await expect(callTool("UpdateCampaignName", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
