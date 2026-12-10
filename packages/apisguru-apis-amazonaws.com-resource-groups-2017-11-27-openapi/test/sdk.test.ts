import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  ResourceGroupsApiError,
  ResourceGroupsClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  resolvePathTemplate,
  resolveSameOrigin,
  resourceTagsPath,
  serviceUrl,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools, toolPath } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://resource-groups.us-east-1.amazonaws.com";
const GROUP_ARN = "arn:aws:resource-groups:us-east-1:123456789012:group/MyGroup";
const RESOURCE_ARN = "arn:aws:ec2:us-east-1:123456789012:instance/i-0123456789abcdef0";

describe("ResourceGroupsClient", () => {
  test("defaults to the regional service URL and honours overrides", () => {
    expect(DEFAULT_REGION).toBe("us-east-1");
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(serviceUrl("eu-west-1")).toBe("https://resource-groups.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl("/groups")).toBe(`${BASE}/groups`);
    expect(createClient({ region: "eu-west-1" }).buildUrl("/groups")).toBe(
      "https://resource-groups.eu-west-1.amazonaws.com/groups"
    );
    expect(
      new ResourceGroupsClient({ baseUrl: "https://example.test/" }).buildUrl("/groups")
    ).toBe("https://example.test/groups");
  });

  test("createGroup POSTs the JSON body and returns the created group", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Group: { GroupArn: GROUP_ARN, Name: "MyGroup", Description: "demo" },
        Tags: { Stage: "Test" },
      })
    );
    const client = new ResourceGroupsClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 sig" },
    });

    const res = await client.createGroup({
      Name: "MyGroup",
      Description: "demo",
      ResourceQuery: { Type: "TAG_FILTERS_1_0", Query: "{\"ResourceTypeFilters\":[\"AWS::AllSupported\"]}" },
      Tags: { Stage: "Test" },
    });

    expect(res.Group?.Name).toBe("MyGroup");
    expect(res.Tags?.Stage).toBe("Test");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/groups`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("MyGroup");
  });

  test("getTags, tag and untag use the /resources/{Arn}/tags path with the right verbs", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.method === "GET") {
        return json({ Arn: GROUP_ARN, Tags: { Stage: "Test", Team: "core" } });
      }
      if (call.method === "PUT") {
        return json({ Arn: GROUP_ARN, Tags: { Stage: "Deploy" } });
      }
      return json({ Arn: GROUP_ARN, Keys: ["Team"] });
    });
    const client = new ResourceGroupsClient({ fetch });

    const tags = await client.getTags(GROUP_ARN);
    expect(tags.Tags?.Team).toBe("core");
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/resources/${encodeURIComponent(GROUP_ARN)}/tags`
    );
    expect(callAt(calls, 0).body).toBeUndefined();

    const tagged = await client.tag(GROUP_ARN, { Tags: { Stage: "Deploy" } });
    expect(tagged.Tags?.Stage).toBe("Deploy");
    expect(callAt(calls, 1).method).toBe("PUT");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ Tags: { Stage: "Deploy" } });

    const untagged = await client.untag(GROUP_ARN, { Keys: ["Team"] });
    expect(untagged.Keys).toEqual(["Team"]);
    expect(callAt(calls, 2).method).toBe("PATCH");
    expect(JSON.parse(callAt(calls, 2).body ?? "{}")).toEqual({ Keys: ["Team"] });

    const templated = await client.getTags({ path: "/resources/{Arn}/tags", Arn: GROUP_ARN });
    expect(templated.Arn).toBe(GROUP_ARN);
    expect(callAt(calls, 3).url).toBe(`${BASE}/resources/${encodeURIComponent(GROUP_ARN)}/tags`);
  });

  test("listGroups forwards both pagination spellings as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        GroupIdentifiers: [{ GroupName: "MyGroup", GroupArn: GROUP_ARN }],
        NextToken: "n2",
      })
    );
    const client = new ResourceGroupsClient({ fetch });

    const res = await client.listGroups({
      Filters: [{ Name: "resource-type", Values: ["AWS::EC2::Instance"] }],
      maxResults: 10,
      nextToken: "n1",
    });

    expect(res.GroupIdentifiers?.[0]?.GroupName).toBe("MyGroup");
    expect(res.NextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/groups-list?maxResults=10&nextToken=n1`);
    expect(call.method).toBe("POST");
  });

  test("listGroupResources and searchResources paginate and return identifiers", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.includes("/resources/search")) {
        return json({
          ResourceIdentifiers: [{ ResourceArn: RESOURCE_ARN, ResourceType: "AWS::EC2::Instance" }],
          NextToken: "s2",
        });
      }
      return json({
        Resources: [
          { Identifier: { ResourceArn: RESOURCE_ARN }, Status: { Name: "PENDING" } },
        ],
        NextToken: "g2",
      });
    });
    const client = new ResourceGroupsClient({ fetch });

    const grouped = await client.listGroupResources({ Group: "MyGroup", MaxResults: 5 });
    expect(grouped.Resources?.[0]?.Status?.Name).toBe("PENDING");
    expect(callAt(calls, 0).url).toBe(`${BASE}/list-group-resources?MaxResults=5`);

    const searched = await client.searchResources({
      ResourceQuery: { Type: "TAG_FILTERS_1_0", Query: "{}" },
      NextToken: "s1",
    });
    expect(searched.ResourceIdentifiers?.[0]?.ResourceType).toBe("AWS::EC2::Instance");
    expect(callAt(calls, 1).url).toBe(`${BASE}/resources/search?NextToken=s1`);
  });

  test("groupResources and ungroupResources report succeeded, failed and pending ARNs", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Succeeded: [RESOURCE_ARN],
        Failed: [{ ResourceArn: "arn:aws:s3:::bucket", ErrorCode: "NotFound", ErrorMessage: "gone" }],
        Pending: [{ ResourceArn: "arn:aws:sqs:us-east-1:123456789012:queue" }],
      })
    );
    const client = new ResourceGroupsClient({ fetch });

    const added = await client.groupResources({
      Group: "MyGroup",
      ResourceArns: [RESOURCE_ARN],
    });
    expect(added.Succeeded).toEqual([RESOURCE_ARN]);
    expect(added.Failed?.[0]?.ErrorCode).toBe("NotFound");
    expect(added.Pending?.[0]?.ResourceArn).toContain("sqs");
    expect(callAt(calls, 0).url).toBe(`${BASE}/group-resources`);

    const removed = await client.ungroupResources({
      Group: GROUP_ARN,
      ResourceArns: [RESOURCE_ARN],
    });
    expect(removed.Succeeded).toEqual([RESOURCE_ARN]);
    expect(callAt(calls, 1).url).toBe(`${BASE}/ungroup-resources`);
  });

  test("account settings, group query and configuration operations round-trip", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.endsWith("/get-account-settings")) {
        return json({ AccountSettings: { GroupLifecycleEventsStatus: "ACTIVE" } });
      }
      if (call.url.endsWith("/update-account-settings")) {
        return json({ AccountSettings: { GroupLifecycleEventsDesiredStatus: "INACTIVE" } });
      }
      if (call.url.endsWith("/get-group-query")) {
        return json({ GroupQuery: { GroupName: "MyGroup", ResourceQuery: { Type: "TAG_FILTERS_1_0" } } });
      }
      if (call.url.endsWith("/update-group-query")) {
        return json({
          GroupQuery: { GroupName: "MyGroup", ResourceQuery: { Type: "CLOUDFORMATION_STACK_1_0" } },
        });
      }
      if (call.url.endsWith("/get-group-configuration")) {
        return json({ GroupConfiguration: { Status: "UPDATE_COMPLETE" } });
      }
      return json({});
    });
    const client = new ResourceGroupsClient({ fetch });

    expect((await client.getAccountSettings()).AccountSettings?.GroupLifecycleEventsStatus).toBe(
      "ACTIVE"
    );
    expect(
      (await client.updateAccountSettings({ GroupLifecycleEventsDesiredStatus: "INACTIVE" }))
        .AccountSettings?.GroupLifecycleEventsDesiredStatus
    ).toBe("INACTIVE");
    expect((await client.getGroupQuery({ Group: "MyGroup" })).GroupQuery?.GroupName).toBe(
      "MyGroup"
    );
    expect(
      (await client.updateGroupQuery({ Group: "MyGroup", ResourceQuery: { Type: "CLOUDFORMATION_STACK_1_0" } }))
        .GroupQuery?.ResourceQuery.Type
    ).toBe("CLOUDFORMATION_STACK_1_0");
    expect(
      (await client.getGroupConfiguration({ Group: "MyGroup" })).GroupConfiguration?.Status
    ).toBe("UPDATE_COMPLETE");
    await client.putGroupConfiguration({
      Group: "MyGroup",
      Configuration: [{ Type: "AWS::EC2::HostManagement", Parameters: [{ Name: "allowed-host-count", Values: ["5"] }] }],
    });
    expect(callAt(calls, 5).url).toBe(`${BASE}/put-group-configuration`);
  });

  test("crud operations for groups hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.endsWith("/get-group")) {
        return json({ Group: { GroupArn: GROUP_ARN, Name: "MyGroup" } });
      }
      if (call.url.endsWith("/delete-group")) {
        return json({ Group: { GroupArn: GROUP_ARN, Name: "MyGroup" } });
      }
      return json({ Group: { GroupArn: GROUP_ARN, Name: "MyGroup", Description: "new" } });
    });
    const client = new ResourceGroupsClient({ fetch });

    expect((await client.getGroup({ Group: "MyGroup" })).Group?.Name).toBe("MyGroup");
    expect((await client.deleteGroup({ Group: "MyGroup" })).Group?.GroupArn).toBe(GROUP_ARN);
    expect((await client.updateGroup({ Group: "MyGroup", Description: "new" })).Group?.Description).toBe(
      "new"
    );
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/get-group",
      "/delete-group",
      "/update-group",
    ]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ GroupIdentifiers: [] });
    });
    const client = new ResourceGroupsClient({ fetch, maxRetries: 2 });

    const res = await client.listGroups({});

    expect(res.GroupIdentifiers).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ResourceGroupsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );
    const client = new ResourceGroupsClient({ fetch });

    let caught: unknown;
    try {
      await client.getGroup({ Group: "MyGroup" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ResourceGroupsApiError);
    const apiError = caught as ResourceGroupsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ResourceGroupsClient({ fetch, maxRetries: 1 });

    await expect(client.getAccountSettings()).rejects.toBeInstanceOf(ResourceGroupsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ResourceGroupsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.searchResources({ ResourceQuery: { Type: "TAG_FILTERS_1_0" } })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ResourceGroupsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getTags(GROUP_ARN)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/groups")).toBe(`${BASE}/groups`);
  });

  test("appendQuery, resourceTagsPath and resolvePathTemplate helpers behave", () => {
    expect(appendQuery("/groups", { a: undefined })).toBe("/groups");
    expect(appendQuery("/groups", { a: "1" })).toBe("/groups?a=1");
    expect(appendQuery("/groups?x=0", { a: "1" })).toBe("/groups?x=0&a=1");
    expect(resourceTagsPath(GROUP_ARN)).toBe(
      `/resources/${encodeURIComponent(GROUP_ARN)}/tags`
    );
    expect(() => resourceTagsPath("")).toThrow(/Arn is required/);
    expect(resolvePathTemplate({ path: "/resources/{Arn}/tags", Arn: GROUP_ARN })).toBe(
      `/resources/${encodeURIComponent(GROUP_ARN)}/tags`
    );
    expect(() => resolvePathTemplate({ path: "/resources/{Arn}/tags" })).toThrow(
      /Missing path parameter/
    );
  });

  test("every SDK endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete =
        endpoint.path.includes("{Arn}")
          ? resolvePathTemplate({ path: endpoint.path, Arn: GROUP_ARN })
          : endpoint.path;
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.search).toBe("");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 18 unique operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(18);
    const operations = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(operations.size).toBe(18);
    expect(SDK_ENDPOINTS.filter((e) => e.path === "/resources/{Arn}/tags")).toHaveLength(3);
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
    expect(findTool("CreateGroup")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateGroup")?.inputSchema.safeParse({ Name: "MyGroup" }).success).toBe(true);
    expect(
      findTool("CreateGroup")?.inputSchema.safeParse({ Name: "bad name!" }).success
    ).toBe(false);
    expect(
      findTool("GroupResources")?.inputSchema.safeParse({ Group: "g", ResourceArns: [] }).success
    ).toBe(false);
    expect(
      findTool("ListGroups")?.inputSchema.safeParse({ maxResults: 500 }).success
    ).toBe(false);
    expect(
      findTool("GetTags")?.inputSchema.safeParse({ Arn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Group: { GroupArn: GROUP_ARN, Name: "MyGroup" } })
    );
    const client = new ResourceGroupsClient({ fetch });

    const res = await callTool("GetGroup", { Group: "MyGroup" }, client);

    expect((res as { Group?: { Name?: string } }).Group?.Name).toBe("MyGroup");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/get-group`);
    expect(call.method).toBe("POST");
  });

  test("tag tool handler resolves the Arn path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: GROUP_ARN, Tags: { A: "b" } }));
    const client = new ResourceGroupsClient({ fetch });

    await callTool("Tag", { Arn: GROUP_ARN, Tags: { A: "b" } }, client);

    expect(callAt(calls, 0).url).toBe(`${BASE}/resources/${encodeURIComponent(GROUP_ARN)}/tags`);
    expect(callAt(calls, 0).method).toBe("PUT");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ResourceGroupsClient({ fetch });

    await expect(callTool("CreateGroup", { Name: "" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("toolPath resolves the templated path", () => {
    const tagsTool = findTool("GetTags");
    if (tagsTool === undefined) {
      throw new Error("GetTags tool missing");
    }
    expect(toolPath(tagsTool, { Arn: GROUP_ARN })).toBe(
      `/resources/${encodeURIComponent(GROUP_ARN)}/tags`
    );
    const groupsTool = findTool("CreateGroup");
    if (groupsTool === undefined) {
      throw new Error("CreateGroup tool missing");
    }
    expect(toolPath(groupsTool)).toBe("/groups");
  });
});
