import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  PersonalizeApiError,
  PersonalizeClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  resolveSameOrigin,
  targetPath,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools, splitPage } from "../src/mcp";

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

const BASE = "https://personalize.us-east-1.amazonaws.com";
const GROUP_ARN = "arn:aws:personalize:us-east-1:123456789012:dataset-group/my-group";
const ROLE_ARN = "arn:aws:iam::123456789012:role/PersonalizeRole";

describe("origin locking", () => {
  test("resolveSameOrigin refuses foreign origins and drops the documentation fragment", () => {
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
    expect(resolveSameOrigin(BASE, targetPath("ListCampaigns"))).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("appendQuery keeps the fragment last", () => {
    expect(appendQuery("/#X-Amz-Target=A.B", {})).toBe("/#X-Amz-Target=A.B");
    expect(appendQuery("/#X-Amz-Target=A.B", { maxResults: 5 })).toBe(
      "/?maxResults=5#X-Amz-Target=A.B"
    );
  });
});

describe("PersonalizeClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().origin).toBe(BASE);
    expect(new PersonalizeClient({ region: "eu-west-1" }).origin).toBe(
      "https://personalize.eu-west-1.amazonaws.com"
    );
  });

  test("CreateDatasetGroup POSTs the body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasetGroupArn: GROUP_ARN, domain: "ECOMMERCE" }));
    const client = new PersonalizeClient({ fetch, headers: { "X-Amz-Date": "20180522T000000Z" } });

    const res = await client.call("CreateDatasetGroup", { name: "my-group" });

    expect(res.datasetGroupArn).toBe(GROUP_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonPersonalize.CreateDatasetGroup");
    expect(call.headers.get("X-Amz-Date")).toBe("20180522T000000Z");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "my-group" });
  });

  test("list operations send pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ campaigns: [], nextToken: "n2" }));
    const client = new PersonalizeClient({ fetch });

    const res = await client.call("ListCampaigns", { solutionArn: GROUP_ARN }, { maxResults: 3, nextToken: "n1" });

    expect(res.nextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=3&nextToken=n1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ solutionArn: GROUP_ARN });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ schemas: [] });
    });
    const client = new PersonalizeClient({ fetch, maxRetries: 2 });

    const res = await client.call("ListSchemas", {});

    expect(res.schemas).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws PersonalizeApiError with the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing group" }, 400)
    );
    const client = new PersonalizeClient({ fetch });

    let caught: unknown;
    try {
      await client.call("DescribeDatasetGroup", { datasetGroupArn: GROUP_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PersonalizeApiError);
    const apiError = caught as PersonalizeApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("missing group");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PersonalizeClient({ fetch, maxRetries: 1 });

    await expect(client.call("ListRecipes", {})).rejects.toBeInstanceOf(PersonalizeApiError);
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
    const client = new PersonalizeClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("ListSchemas", {})).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one POST endpoint per operation with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_IDS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(targetPath(endpoint.operationId));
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
    expect(findTool("DescribeDatasetGroup")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeDatasetGroup")?.inputSchema.safeParse({ datasetGroupArn: "nope" }).success).toBe(false);
    expect(
      findTool("DescribeDatasetGroup")?.inputSchema.safeParse({ datasetGroupArn: GROUP_ARN }).success
    ).toBe(true);
    expect(findTool("CreateDataset")?.inputSchema.safeParse({ name: "d" }).success).toBe(false);
    expect(
      findTool("CreateDataset")?.inputSchema.safeParse({
        name: "d",
        schemaArn: GROUP_ARN,
        datasetGroupArn: GROUP_ARN,
        datasetType: "Interactions",
      }).success
    ).toBe(true);
    expect(
      findTool("CreateDatasetGroup")?.inputSchema.safeParse({ name: "g", domain: "NOPE" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("splitPage separates pagination parameters from the body", () => {
    expect(splitPage({ datasetGroupArn: GROUP_ARN, maxResults: 2, nextToken: "t" })).toEqual({
      body: { datasetGroupArn: GROUP_ARN },
      page: { maxResults: 2, nextToken: "t" },
    });
    expect(splitPage({})).toEqual({ body: {}, page: {} });
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ eventTrackerArn: GROUP_ARN, trackingId: "trk" }));
    const client = new PersonalizeClient({ fetch });

    const res = await callTool(
      "CreateEventTracker",
      { name: "tracker", datasetGroupArn: GROUP_ARN },
      client
    );

    expect((res as { trackingId?: string }).trackingId).toBe("trk");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonPersonalize.CreateEventTracker");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PersonalizeClient({ fetch });

    await expect(callTool("DescribeDatasetGroup", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool runs a paginated list tool end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ datasetGroups: [{ name: "g" }] }));
    const client = new PersonalizeClient({ fetch });

    const res = await callTool("ListDatasetGroups", { maxResults: 1 }, client);

    expect((res as { datasetGroups?: unknown[] }).datasetGroups).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("TagResource forwards a tag list and DeleteSchema sends the ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PersonalizeClient({ fetch });

    await callTool("TagResource", { resourceArn: GROUP_ARN, tags: [{ key: "env", value: "test" }] }, client);
    await callTool("DeleteSchema", { schemaArn: GROUP_ARN }, client);

    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      resourceArn: GROUP_ARN,
      tags: [{ key: "env", value: "test" }],
    });
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe("AmazonPersonalize.DeleteSchema");
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("role ARN schema accepts an IAM role and rejects a dataset ARN", () => {
    const schema = findTool("CreateDatasetImportJob")?.inputSchema;
    const base = { jobName: "j", datasetArn: GROUP_ARN, dataSource: { dataLocation: "s3://b/k" } };
    expect(schema?.safeParse({ ...base, roleArn: ROLE_ARN }).success).toBe(true);
    expect(schema?.safeParse({ ...base, roleArn: GROUP_ARN }).success).toBe(false);
  });
});
