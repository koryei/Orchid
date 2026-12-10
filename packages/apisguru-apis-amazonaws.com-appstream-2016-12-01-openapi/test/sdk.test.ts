import { describe, expect, test } from "bun:test";
import {
  AppStreamApiError,
  AppStreamClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  createOperations,
  operationPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://appstream2.us-east-1.amazonaws.com";
const ARN =
  "arn:aws:appstream:us-east-1:123456789012:stack/stack-1/a1b2c3d4-0000-1111-2222-333344445555";

/** A superset payload with a valid value for every field any tool schema requires. */
const VALID_PAYLOAD: JsonObject = {
  AppBlockArn: ARN,
  AppBlockBuilderName: "builder-1",
  FleetName: "fleet-1",
  ApplicationArn: ARN,
  StackName: "stack-1",
  EntitlementName: "entitlement-1",
  ApplicationIdentifier: "app-1",
  UserStackAssociations: [
    { StackName: "stack-1", UserName: "u@example.com", AuthenticationType: "USERPOOL" },
  ],
  SourceImageName: "image-1",
  DestinationImageName: "image-2",
  DestinationRegion: "us-east-1",
  Name: "resource-1",
  SourceS3Location: { S3Bucket: "bucket-1", S3Key: "key-1" },
  Platform: "WINDOWS_SERVER_2019",
  InstanceType: "stream.standard.small",
  VpcConfig: { SubnetIds: ["subnet-1"], SecurityGroupIds: ["sg-1"] },
  IconS3Location: { S3Bucket: "bucket-1", S3Key: "icon.png" },
  LaunchPath: "/opt/app/app",
  Platforms: ["WINDOWS_SERVER_2019"],
  InstanceFamilies: ["GENERAL_PURPOSE"],
  DirectoryName: "corp.example.com",
  OrganizationalUnitDistinguishedNames: ["OU=Computers,DC=corp,DC=example,DC=com"],
  AppVisibility: "ALL",
  Attributes: [{ Name: "costCenter", Value: "123" }],
  UserName: "u@example.com",
  AuthenticationType: "USERPOOL",
  existingImageName: "image-1",
  newImageName: "image-2",
  SessionId: "session-1",
  UserId: "user-1",
  SharedAccountId: "123456789012",
  ResourceArn: ARN,
  Tags: { Environment: "Test" },
  TagKeys: ["Environment"],
  ImagePermissions: { allowFleet: true, allowImageBuilder: true },
};

describe("AppStreamClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new AppStreamClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://appstream2.eu-west-1.amazonaws.com/"
    );
    expect(new AppStreamClient({ baseUrl: `${BASE}/` }).buildUrl("/")).toBe(`${BASE}/`);
  });

  test("operationPath encodes the photon target selector", () => {
    expect(operationPath("CreateFleet")).toBe("/#X-Amz-Target=PhotonAdminProxyService.CreateFleet");
    expect(TARGET_PREFIX).toBe("PhotonAdminProxyService");
  });

  test("call POSTs JSON with the X-Amz-Target header and returns the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Fleet: { Name: "fleet-1", State: "RUNNING" } }));
    const client = new AppStreamClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.call("CreateFleet", {
      Name: "fleet-1",
      InstanceType: "stream.standard.small",
    });

    expect((res.Fleet as JsonObject).Name).toBe("fleet-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PhotonAdminProxyService.CreateFleet`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("PhotonAdminProxyService.CreateFleet");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("fleet-1");
  });

  test("query parameters keep the target fragment at the end of the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ AppBlockBuilders: [] }));
    const client = new AppStreamClient({ fetch });

    await client.call("DescribeAppBlockBuilders", {}, { query: { MaxResults: 5, NextToken: "t1" } });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=PhotonAdminProxyService.DescribeAppBlockBuilders`
    );
  });

  test("named operation methods dispatch to their own endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ Stacks: [{ Name: "stack-1" }] }));
    const ops = createOperations(new AppStreamClient({ fetch }));

    await ops.DescribeStacks({ Names: ["stack-1"] });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PhotonAdminProxyService.DescribeStacks`);
    expect(call.headers.get("X-Amz-Target")).toBe("PhotonAdminProxyService.DescribeStacks");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Sessions: [] });
    });
    const client = new AppStreamClient({ fetch, maxRetries: 2 });

    const res = await client.call("DescribeSessions", { StackName: "s", FleetName: "f" });

    expect(res.Sessions).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws AppStreamApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AppStreamClient({ fetch });

    let caught: unknown;
    try {
      await client.call("DeleteStack", { Name: "stack-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppStreamApiError);
    const apiError = caught as AppStreamApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AppStreamClient({ fetch, maxRetries: 1 });

    await expect(client.call("StartFleet", { Name: "f" })).rejects.toBeInstanceOf(AppStreamApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppStreamClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("StopFleet", { Name: "f" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppStreamClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("ExpireSession", { SessionId: "s-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("appendQuery preserves fragments and drops empty values", () => {
    expect(appendQuery("/#target", { a: undefined })).toBe("/#target");
    expect(appendQuery("/#target", { a: "1" })).toBe("/?a=1#target");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique POST operation per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_IDS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(operationPath(endpoint.operationId));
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
    expect(findTool("CreateFleet")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateFleet")?.inputSchema.safeParse({
        Name: "fleet-1",
        InstanceType: "stream.standard.small",
      }).success
    ).toBe(true);
    expect(
      findTool("CreateFleet")?.inputSchema.safeParse({ Name: "", InstanceType: "x" }).success
    ).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ ResourceArn: ARN }).success).toBe(false);
    expect(
      findTool("CreateStreamingURL")?.inputSchema.safeParse({ StackName: "s", FleetName: "f" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Stacks: [{ Name: "stack-1", State: "ACTIVE" }] })
    );
    const client = new AppStreamClient({ fetch });

    const res = await callTool("DescribeStacks", { Names: ["stack-1"] }, client);

    const stacks = res.Stacks as Array<JsonObject>;
    expect(stacks[0]?.Name).toBe("stack-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PhotonAdminProxyService.DescribeStacks`);
    expect(call.method).toBe("POST");
  });

  test("handler forwards query parameters outside the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Images: [] }));
    const client = new AppStreamClient({ fetch });

    await callTool("DescribeImages", { query: { MaxResults: "2", NextToken: "abc" } }, client);

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=2&NextToken=abc#X-Amz-Target=PhotonAdminProxyService.DescribeImages`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.query).toBeUndefined();
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppStreamClient({ fetch });

    await expect(callTool("DisableUser", { UserName: "u@example.com" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("every tool handler is wired to a real operation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppStreamClient({ fetch });

    for (const tool of MCP_TOOLS) {
      await tool.handler(VALID_PAYLOAD, client);
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
    for (const [index, call] of calls.entries()) {
      const tool = MCP_TOOLS[index];
      expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET_PREFIX}.${tool?.name ?? ""}`);
      expect(call.method).toBe("POST");
      expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.${tool?.name ?? ""}`);
    }
  });

  test("getSharedClient is stable and callTool rejects unknown tool names", async () => {
    expect(getSharedClient()).toBe(getSharedClient());
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
