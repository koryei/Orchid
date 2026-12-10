/**
 * Tests for the Snowball SDK, MCP server and URL helpers.
 *
 * Every network interaction is served by a deterministic in-memory fetch
 * mock, so the suite is stateful, offline and repeatable.
 */
import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SnowballApiError,
  SnowballClient,
  createClient,
  targetPath,
  type SnowballResponse,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, parseTemplate, resolveSameOrigin } from "../src/url";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function sentBody(call: RecordedCall): SnowballResponse {
  return JSON.parse(call.body ?? "{}") as SnowballResponse;
}

describe("URL helpers", () => {
  test("parseTemplate splits the X-Amz-Target fragment into fixed parameters", () => {
    expect(parseTemplate(targetPath("CancelJob"))).toEqual({
      path: "/",
      fixed: { "X-Amz-Target": "AWSIESnowballJobManagementService.CancelJob" },
      requiredKeys: [],
    });
    expect(parseTemplate("/clusters/{id}#token")).toEqual({
      path: "/clusters/{id}",
      fixed: {},
      requiredKeys: ["token"],
    });
    expect(parseTemplate("/")).toEqual({ path: "/", fixed: {}, requiredKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/clusters/{id}", { id: "c-1" })).toBe("/clusters/c-1");
    expect(fillPath("/tags/{arn}", { arn: "arn:aws:s3:::b" })).toBe("/tags/arn%3Aaws%3As3%3A%3A%3Ab");
    expect(() => fillPath("/clusters/{id}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { MaxResults: undefined, NextToken: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/", { tag: ["a", "b"] })).toBe("/?tag=a&tag=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(DEFAULT_BASE_URL, "/")).toBe(`${DEFAULT_BASE_URL}/`);
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SnowballClient", () => {
  test("defaults to the documented regional endpoint and honours overrides", () => {
    expect(DEFAULT_BASE_URL).toBe("https://snowball.us-east-1.amazonaws.com");
    expect(createClient().buildUrl("/")).toBe(`${DEFAULT_BASE_URL}/`);
    expect(new SnowballClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://snowball.eu-west-1.amazonaws.com"
    );
    expect(new SnowballClient({ baseUrl: "http://localhost:8080" }).endpoint).toBe(
      "http://localhost:8080"
    );
  });

  test("cancelJob posts the JSON target header and body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SnowballClient({ fetch, headers: { Authorization: "signed" } });

    const res = await client.cancelJob({ JobId: "JID1" });

    expect(res.status).toBe(200);
    expect(res.data).toEqual({});
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    const url = new URL(call.url);
    expect(url.origin).toBe(DEFAULT_BASE_URL);
    expect(url.searchParams.get("X-Amz-Target")).toBe("AWSIESnowballJobManagementService.CancelJob");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSIESnowballJobManagementService.CancelJob");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("Authorization")).toBe("signed");
    expect(sentBody(call)).toEqual({ JobId: "JID1" });
  });

  test("createAddress sends the nested address document", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AddressId: "ADID1234ab12-3eec-4eb3-9be6-9374c10eb51b" })
    );
    const client = new SnowballClient({ fetch });

    const res = await client.createAddress({
      Address: { City: "Seattle", Country: "US", Street1: "123 Main Street" },
    });

    expect(res.data.AddressId).toBe("ADID1234ab12-3eec-4eb3-9be6-9374c10eb51b");
    expect(sentBody(callAt(calls, 0))).toEqual({
      Address: { City: "Seattle", Country: "US", Street1: "123 Main Street" },
    });
  });

  test("describeAddresses forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Addresses: [], NextToken: "n2" }));

    const res = await new SnowballClient({ fetch }).describeAddresses(
      { MaxResults: 10, NextToken: "n1" },
      {}
    );

    expect(res.data.NextToken).toBe("n2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("n1");
  });

  test("describeJob returns metadata, request id and job parts", async () => {
    const { fetch } = mockFetch(() =>
      json({
        JobMetadata: { JobId: "JID1", JobState: "New", SnowballType: "EDGE" },
        SubJobMetadata: [{ JobId: "JID2" }],
        requestId: "req-1",
      })
    );

    const res = await new SnowballClient({ fetch }).describeJob({ JobId: "JID1" });

    expect(res.requestId).toBe("req-1");
    const metadata = res.data.JobMetadata as SnowballResponse;
    expect(metadata.JobState).toBe("New");
    expect(Array.isArray(res.data.SubJobMetadata)).toBe(true);
  });

  test("listJobs sends an empty body when no filters are given", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ JobListEntries: [{ JobId: "JID1", JobState: "Complete" }], NextToken: "n2" })
    );

    const res = await new SnowballClient({ fetch }).listJobs();

    expect(Array.isArray(res.data.JobListEntries)).toBe(true);
    expect(sentBody(callAt(calls, 0))).toEqual({});
  });

  test("getJobUnlockCode surfaces the unlock code of a job", async () => {
    const { fetch } = mockFetch(() => json({ UnlockCode: "12345-abcde-56789-fghij-01234" }));

    const res = await new SnowballClient({ fetch }).getJobUnlockCode({ JobId: "JID1" });

    expect(res.data.UnlockCode).toBe("12345-abcde-56789-fghij-01234");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ SnowballLimit: 1, SnowballsInUse: 0 });
    });

    const res = await new SnowballClient({ fetch, maxRetries: 2 }).getSnowballUsage();

    expect(res.data.SnowballLimit).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("throws SnowballApiError carrying status and code on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "InvalidAccessKeyId", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await new SnowballClient({ fetch }).describeCluster({ ClusterId: "CID1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SnowballApiError);
    const apiError = caught as SnowballApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.code).toBe("InvalidAccessKeyId");
    expect(apiError.body.message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));

    await expect(
      new SnowballClient({ fetch, maxRetries: 1 }).updateJob({ JobId: "JID1" })
    ).rejects.toBeInstanceOf(SnowballApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );

    await expect(
      new SnowballClient({ fetch, timeoutMs: 1, maxRetries: 0 }).listClusters()
    ).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const spec = parseTemplate(endpoint.path);
      const url = new URL(client.buildUrl(fillPath(spec.path, {}), spec.fixed));
      expect(url.origin).toBe(DEFAULT_BASE_URL);
      expect(spec.fixed["X-Amz-Target"]).toBe(`AWSIESnowballJobManagementService.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 27 unique POST operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(27);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSIESnowballJobManagementService.")).toBe(true);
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
    expect(findTool("DescribeJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeJob")?.inputSchema.safeParse({ JobId: "JID1" }).success).toBe(true);
    expect(findTool("DescribeJob")?.inputSchema.safeParse({ JobId: "JID1", Extra: 1 }).success).toBe(false);
    expect(findTool("CreateCluster")?.inputSchema.safeParse({ JobType: "IMPORT" }).success).toBe(false);
    expect(
      findTool("CreateCluster")?.inputSchema.safeParse({
        JobType: "LOCAL_USE",
        AddressId: "ADID1",
        SnowballType: "EDGE",
        ShippingOption: "SECOND_DAY",
      }).success
    ).toBe(true);
    expect(findTool("UpdateJobShipmentState")?.inputSchema.safeParse({ JobId: "JID1" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ClusterMetadata: { ClusterId: "CID1", ClusterState: "Pending" } })
    );
    const client = new SnowballClient({ fetch });

    const res = await callTool("DescribeCluster", { ClusterId: "CID1" }, client);

    const data = (res as { data: SnowballResponse }).data;
    expect((data.ClusterMetadata as SnowballResponse).ClusterState).toBe("Pending");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).searchParams.get("X-Amz-Target")).toBe(
      "AWSIESnowballJobManagementService.DescribeCluster"
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SnowballClient({ fetch });

    await expect(callTool("GetJobManifest", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
