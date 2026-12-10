import { describe, expect, test } from "bun:test";
import {
  CloudHsmApiError,
  CloudHsmClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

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

const BASE = "https://cloudhsm.us-east-1.amazonaws.com";
const CERT = "A".repeat(600);

describe("CloudHsmClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new CloudHsmClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://cloudhsm.eu-west-1.amazonaws.com/"
    );
  });

  test("createHapg POSTs JSON with the X-Amz-Target header and returns the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ HapgArn: "arn:aws:cloudhsm:us-east-1:123456789012:hapg-1a2b3c4d" }));
    const client = new CloudHsmClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createHapg({ Label: "group-one" });

    expect(res.HapgArn).toBe("arn:aws:cloudhsm:us-east-1:123456789012:hapg-1a2b3c4d");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=CloudHsmFrontendService.CreateHapg`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateHapg`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Label).toBe("group-one");
  });

  test("listHsms forwards the pagination token in the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ HsmList: ["arn:aws:cloudhsm:us-east-1:123456789012:hsm-1a2b3c4d"], NextToken: "t2" })
    );
    const client = new CloudHsmClient({ fetch });

    const res = await client.listHsms({ NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.HsmList?.[0]).toContain("hsm-");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=CloudHsmFrontendService.ListHsms`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ NextToken: "t1" });
  });

  test("listAvailableZones sends an empty object payload by default", async () => {
    const { fetch, calls } = mockFetch(() => json({ AZList: ["us-east-1a", "us-east-1b"] }));
    const client = new CloudHsmClient({ fetch });

    const res = await client.listAvailableZones();

    expect(res.AZList).toHaveLength(2);
    expect(callAt(calls, 0).body).toBe("{}");
  });

  test("getConfig returns the configuration file and credentials", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ConfigType: "CUSTOMER_HSM", ConfigFile: "chrystoki.conf", ConfigCred: "server.pem" })
    );
    const client = new CloudHsmClient({ fetch });

    const res = await client.getConfig({
      ClientArn: "arn:aws:cloudhsm:us-east-1:123456789012:client-1a2b3c4d",
      ClientVersion: "5.3",
      HapgList: ["arn:aws:cloudhsm:us-east-1:123456789012:hapg-1a2b3c4d"],
    });

    expect(res.ConfigFile).toBe("chrystoki.conf");
    expect(res.ConfigType).toBe("CUSTOMER_HSM");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.ClientVersion).toBe("5.3");
  });

  test("addTagsToResource sends the tag list", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "ok" }));
    const client = new CloudHsmClient({ fetch });

    const res = await client.addTagsToResource({
      ResourceArn: "arn:aws:cloudhsm:us-east-1:123456789012:hapg-1a2b3c4d",
      TagList: [{ Key: "team", Value: "crypto" }],
    });

    expect(res.Status).toBe("ok");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as { TagList: Array<{ Key: string }> };
    expect(sent.TagList[0]?.Key).toBe("team");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ HsmArn: "arn:aws:cloudhsm:us-east-1:123456789012:hsm-1a2b3c4d" });
    });
    const client = new CloudHsmClient({ fetch, maxRetries: 2 });

    const res = await client.describeHsm({ HsmSerialNumber: "1234567890" });

    expect(res.HsmArn).toContain("hsm-");
    expect(calls).toHaveLength(2);
  });

  test("throws CloudHsmApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad request" }, 400)
    );
    const client = new CloudHsmClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteHapg({ HapgArn: "arn:aws:cloudhsm:us-east-1:123456789012:hapg-1a2b3c4d" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudHsmApiError);
    const apiError = caught as CloudHsmApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CloudHsmClient({ fetch, maxRetries: 1 });

    await expect(client.listLunaClients()).rejects.toBeInstanceOf(CloudHsmApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudHsmClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteHsm({ HsmArn: "arn:aws:cloudhsm:us-east-1:123456789012:hsm-1a2b3c4d" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudHsmClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.modifyLunaClient({
        ClientArn: "arn:aws:cloudhsm:us-east-1:123456789012:client-1a2b3c4d",
        Certificate: CERT,
      })
    ).rejects.toThrow();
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
      expect(url.hash).toBe(endpoint.path.slice(1));
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 20 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(20);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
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
    expect(findTool("DescribeHsm")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeHsm")?.inputSchema.safeParse({ HsmSerialNumber: "1234" }).success
    ).toBe(true);
    expect(findTool("CreateHapg")?.inputSchema.safeParse({ Label: "bad label!" }).success).toBe(false);
    expect(findTool("CreateHapg")?.inputSchema.safeParse({ Label: "good-label_1" }).success).toBe(
      true
    );
    expect(
      findTool("CreateHsm")?.inputSchema.safeParse({
        SubnetId: "subnet-1a2b3c4d",
        SshKey: "ssh-rsa AAAA",
        IamRoleArn: "arn:aws:iam::123456789012:role/cloudhsm",
        SubscriptionType: "PRODUCTION",
      }).success
    ).toBe(true);
    expect(
      findTool("CreateHsm")?.inputSchema.safeParse({
        SubnetId: "not-a-subnet",
        SshKey: "ssh-rsa AAAA",
        IamRoleArn: "arn:aws:iam::123456789012:role/cloudhsm",
        SubscriptionType: "PRODUCTION",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AZList: ["us-east-1a"], HsmArn: "arn:aws:cloudhsm:us-east-1:123456789012:hsm-1a2b3c4d" })
    );
    const client = new CloudHsmClient({ fetch });

    const zones = await callTool("ListAvailableZones", {}, client);
    const hsm = (await callTool("DescribeHsm", { HsmSerialNumber: "1234" }, client)) as {
      HsmArn?: string;
    };

    expect((zones as { AZList?: string[] }).AZList?.[0]).toBe("us-east-1a");
    expect(hsm.HsmArn).toContain("hsm-");
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.DescribeHsm`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudHsmClient({ fetch });

    await expect(callTool("GetConfig", { ClientArn: "nope" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names and getSharedClient is a singleton", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
