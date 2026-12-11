import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LicenseManagerApiError,
  LicenseManagerClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, MCP_TOOL_NAMES, callTool, findTool, listTools } from "../src/mcp";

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

const BASE = "https://license-manager.us-east-1.amazonaws.com";
const LICENSE_ARN = "arn:aws:license-manager:us-east-1:123456789012:license:l-abc123";
const CONFIG_ARN = "arn:aws:license-manager:us-east-1:123456789012:license-configuration:lic-abc123";

describe("LicenseManagerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new LicenseManagerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://license-manager.eu-west-1.amazonaws.com/"
    );
  });

  test("getServiceSettings POSTs to / with the AWS JSON target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ S3BucketArn: "arn:aws:s3:::reports", EnableCrossAccountsDiscovery: true })
    );
    const client = new LicenseManagerClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getServiceSettings();

    expect(res.S3BucketArn).toBe("arn:aws:s3:::reports");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}GetServiceSettings`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("getLicense sends the request body and returns the license", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ License: { LicenseArn: LICENSE_ARN, Status: "AVAILABLE" } })
    );
    const client = new LicenseManagerClient({ fetch });

    const res = await client.getLicense({ LicenseArn: LICENSE_ARN });

    expect((res.License as JsonObject).Status).toBe("AVAILABLE");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}GetLicense`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).LicenseArn).toBe(LICENSE_ARN);
  });

  test("createLicenseConfiguration sends the whole configuration body", async () => {
    const { fetch, calls } = mockFetch(() => json({ LicenseConfigurationArn: CONFIG_ARN }));
    const client = new LicenseManagerClient({ fetch });

    const res = await client.createLicenseConfiguration({
      Name: "prod-cores",
      LicenseCountingType: "Core",
      LicenseCount: 12,
      LicenseCountHardLimit: true,
    });

    expect(res.LicenseConfigurationArn).toBe(CONFIG_ARN);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("prod-cores");
    expect(sent.LicenseCountingType).toBe("Core");
    expect(sent.LicenseCount).toBe(12);
  });

  test("listLicenses forwards pagination and filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Licenses: [{ LicenseArn: LICENSE_ARN }], NextToken: "t2" })
    );
    const client = new LicenseManagerClient({ fetch });

    const res = await client.listLicenses({
      MaxResults: 25,
      NextToken: "t1",
      Filters: [{ Name: "Status", Values: ["AVAILABLE"] }],
    });

    expect(res.NextToken).toBe("t2");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(25);
    expect(sent.NextToken).toBe("t1");
    expect((sent.Filters as JsonObject[])[0]?.Name).toBe("Status");
  });

  test("deleteLicense tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new LicenseManagerClient({ fetch });

    const res = await client.deleteLicense({ LicenseArn: LICENSE_ARN, SourceVersion: "1" });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}DeleteLicense`);
  });

  test("checkoutLicense returns the signed token payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CheckoutType: "PROVISIONAL", LicenseConsumptionToken: "tok-1" })
    );
    const client = new LicenseManagerClient({ fetch });

    const res = await client.checkoutLicense({
      ProductSKU: "sku-1",
      CheckoutType: "PROVISIONAL",
      KeyFingerprint: "fp-1",
      Entitlements: [{ Name: "cores", Unit: "Count", Value: "4" }],
      ClientToken: "client-1",
    });

    expect(res.LicenseConsumptionToken).toBe("tok-1");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}CheckoutLicense`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Tokens: [] });
    });
    const client = new LicenseManagerClient({ fetch, maxRetries: 2 });

    const res = await client.listTokens();

    expect(res.Tokens).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws LicenseManagerApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad arn" }, 400)
    );
    const client = new LicenseManagerClient({ fetch });

    let caught: unknown;
    try {
      await client.getGrant({ GrantArn: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LicenseManagerApiError);
    const apiError = caught as LicenseManagerApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new LicenseManagerClient({ fetch, maxRetries: 1 });

    await expect(client.listLicenses()).rejects.toBeInstanceOf(LicenseManagerApiError);
    expect(calls).toHaveLength(2);
  });

  test("returns raw text for a malformed JSON success body", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = new LicenseManagerClient({ fetch });

    const res = await client.getServiceSettings();

    expect(res as unknown as string).toBe("{not json");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new LicenseManagerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getServiceSettings()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new LicenseManagerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getAccessToken({ Token: "refresh" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${TARGET_PREFIX}`)).toBe(true);
      expect(endpoint.method).toBe("POST");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 50 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(50);
    expect(OPERATION_IDS).toHaveLength(50);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(50);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(50);
    expect(ids.has("AcceptGrant")).toBe(true);
    expect(ids.has("UpdateServiceSettings")).toBe(true);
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
    expect(new Set(MCP_TOOL_NAMES)).toEqual(new Set(OPERATION_IDS));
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
    const getLicense = findTool("GetLicense");
    expect(getLicense?.inputSchema.safeParse({}).success).toBe(false);
    expect(getLicense?.inputSchema.safeParse({ LicenseArn: LICENSE_ARN }).success).toBe(true);

    const acceptGrant = findTool("AcceptGrant");
    expect(acceptGrant?.inputSchema.safeParse({ GrantArn: 42 }).success).toBe(false);

    const createGrant = findTool("CreateGrant");
    expect(
      createGrant?.inputSchema.safeParse({
        ClientToken: "c1",
        GrantName: "g",
        LicenseArn: LICENSE_ARN,
        Principals: [LICENSE_ARN, LICENSE_ARN],
        HomeRegion: "us-east-1",
        AllowedOperations: ["CreateGrant"],
      }).success
    ).toBe(false);

    const listResourceInventory = findTool("ListResourceInventory");
    expect(
      listResourceInventory?.inputSchema.safeParse({
        Filters: [{ Name: "platform", Condition: "SIDEWAYS" }],
      }).success
    ).toBe(false);

    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ LicenseConfiguration: { Name: "prod" } }));
    const client = new LicenseManagerClient({ fetch });

    const res = await callTool("GetLicenseConfiguration", { LicenseConfigurationArn: CONFIG_ARN }, client);

    expect((res as JsonObject).LicenseConfiguration).toEqual({ Name: "prod" });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}GetLicenseConfiguration`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).LicenseConfigurationArn).toBe(CONFIG_ARN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LicenseManagerClient({ fetch });

    await expect(callTool("GetLicense", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
