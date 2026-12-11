import { describe, expect, test } from "bun:test";
import {
  ACTION_METHODS,
  ACTION_NAMES,
  DEFAULT_BASE_URL,
  Ec2ApiError,
  Ec2Client,
  MCP_TOOLS,
  OPERATIONS,
  SDK_ENDPOINTS,
  appendQuery,
  callTool,
  createClient,
  findOperation,
  findTool,
  listTools,
  parseXmlObject,
  resolveSameOrigin,
  serializeParams,
} from "../src/index";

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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://ec2.us-east-1.amazonaws.com";

describe("Ec2Client", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#Action=DescribeInstances")).toBe(
      `${BASE}/#Action=DescribeInstances`
    );
    expect(new Ec2Client({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ec2.eu-west-1.amazonaws.com/"
    );
  });

  test("POSTs the action selectors in the fragment and parameters as a form body", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<DescribeInstancesResponse><reservationSet><item><reservationId>r-1</reservationId></item></reservationSet></DescribeInstancesResponse>"
      )
    );
    const client = new Ec2Client({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.callJson("DescribeInstances", { InstanceId: ["i-1", "i-2"] });

    expect((res["reservationSet"] as Record<string, unknown>)["item"]).toBeDefined();
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?Action=DescribeInstances&Version=2016-11-15#Action=DescribeInstances`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe(
      "application/x-www-form-urlencoded; charset=utf-8"
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBe("InstanceId.1=i-1&InstanceId.2=i-2");
  });

  test("GET actions put every parameter in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeInstancesResponse/>"));
    const client = new Ec2Client({ fetch });

    await client.call("DescribeInstances", { DryRun: true, MaxResults: 5 }, { method: "GET" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.searchParams.get("Action")).toBe("DescribeInstances");
    expect(url.searchParams.get("Version")).toBe("2016-11-15");
    expect(url.searchParams.get("DryRun")).toBe("true");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.hash).toBe("#Action=DescribeInstances");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return xml("<DescribeKeyPairsResponse/>");
    });
    const client = new Ec2Client({ fetch, maxRetries: 2 });

    await client.call("DescribeKeyPairs");

    expect(calls).toHaveLength(2);
  });

  test("throws Ec2ApiError carrying the AWS error code on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<Response><Errors><Error><Code>InvalidParameterValue</Code><Message>bad id</Message></Error></Errors></Response>",
        400
      )
    );
    const client = new Ec2Client({ fetch });

    let caught: unknown;
    try {
      await client.call("DescribeInstances", { InstanceId: ["nope"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Ec2ApiError);
    const apiError = caught as Ec2ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterValue");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new Ec2Client({ fetch, maxRetries: 1 });

    await expect(client.call("TerminateInstances")).rejects.toBeInstanceOf(Ec2ApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Ec2Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("RebootInstances", { InstanceId: ["i-1"] })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Ec2Client({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("StopInstances")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#Action=DescribeVpcs")).toBe(`${BASE}/#Action=DescribeVpcs`);
  });
});

describe("wire helpers", () => {
  test("serializeParams flattens lists and structures into Query notation", () => {
    expect(serializeParams({})).toBe("");
    expect(serializeParams({ DryRun: false })).toBe("DryRun=false");
    expect(
      serializeParams({
        Filter: [{ Name: "tag:team", Value: ["a", "b"] }],
        TagSpecification: { ResourceType: "instance", Tags: [{ Key: "k", Value: "v" }] },
      })
    ).toBe(
      "Filter.1.Name=tag%3Ateam&Filter.1.Value.1=a&Filter.1.Value.2=b&TagSpecification.ResourceType=instance&TagSpecification.Tags.1.Key=k&TagSpecification.Tags.1.Value=v"
    );
  });

  test("appendQuery keeps the action selector in the fragment", () => {
    expect(appendQuery("/#Action=X", "")).toBe("/#Action=X");
    expect(appendQuery("/#Action=X", "a=1")).toBe("/?a=1#Action=X");
    expect(appendQuery("/?x=0#Action=X", "a=1")).toBe("/?x=0&a=1#Action=X");
    expect(appendQuery("/plain", "a=1")).toBe("/plain?a=1");
  });

  test("parseXmlObject nests elements, collects repeats and decodes entities", () => {
    const parsed = parseXmlObject(
      `<?xml version="1.0" encoding="UTF-8"?>
       <DescribeVpcsResponse>
         <requestId>req-1</requestId>
         <vpcSet>
           <item><vpcId>vpc-1</vpcId><isDefault>true</isDefault></item>
           <item><vpcId>vpc-2</vpcId><isDefault>false</isDefault></item>
         </vpcSet>
         <tagSet><item><key>a&amp;b</key><value>&lt;x&gt;</value></item></tagSet>
         <ResponseMetadata><requestId>req-1</requestId></ResponseMetadata>
       </DescribeVpcsResponse>`
    );
    expect(parsed["requestId"]).toBe("req-1");
    const vpcSet = parsed["vpcSet"] as { item: Array<{ vpcId: string; isDefault: string }> };
    expect(vpcSet.item).toHaveLength(2);
    expect(vpcSet.item[0]?.vpcId).toBe("vpc-1");
    expect(vpcSet.item[1]?.isDefault).toBe("false");
    const tagSet = parsed["tagSet"] as { item: { key: string; value: string } };
    expect(tagSet.item.key).toBe("a&b");
    expect(tagSet.item.value).toBe("<x>");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every action for every documented HTTP method", () => {
    expect(ACTION_METHODS).toEqual(["GET", "POST"]);
    expect(ACTION_NAMES.length).toBeGreaterThan(500);
    expect(SDK_ENDPOINTS).toHaveLength(ACTION_NAMES.length * ACTION_METHODS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${endpoint.path.slice(9)}`);
    }
  });

  test("every endpoint is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(new URL(client.buildUrl(endpoint.path)).origin).toBe(BASE);
    }
    expect(OPERATIONS).toHaveLength(ACTION_NAMES.length);
    expect(findOperation("RunInstances")?.params.some((p) => p.name === "MaxCount")).toBe(true);
    expect(findOperation("RunInstances")?.params.some((p) => p.name === "DryRun" && p.kind === "boolean")).toBe(true);
    expect(findOperation("MissingAction")).toBeUndefined();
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

  test("input schemas reject unknown fields and ill-typed required parameters", () => {
    const allocate = findTool("POST_AllocateHosts");
    expect(allocate).toBeDefined();
    expect(allocate?.inputSchema.safeParse({}).success).toBe(false);
    expect(allocate?.inputSchema.safeParse({ AvailabilityZone: "us-east-1a" }).success).toBe(true);
    expect(
      allocate?.inputSchema.safeParse({ AvailabilityZone: "us-east-1a", Bogus: 1 }).success
    ).toBe(false);
    expect(
      allocate?.inputSchema.safeParse({ AvailabilityZone: "us-east-1a", Quantity: "lots" }).success
    ).toBe(false);
    const describeInstances = findTool("GET_DescribeInstances");
    expect(describeInstances?.inputSchema.safeParse({ DryRun: true }).success).toBe(true);
    expect(describeInstances?.inputSchema.safeParse({ DryRun: "maybe" }).success).toBe(false);
    expect(findTool("Nope")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<DescribeInstancesResponse><reservationSet/></DescribeInstancesResponse>")
    );
    const client = new Ec2Client({ fetch });

    const res = await callTool(
      "GET_DescribeInstances",
      { DryRun: true, Filter: [{ Name: "instance-state-name", Value: ["running"] }] },
      client
    );

    expect(res).toEqual({ reservationSet: "" });
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Action")).toBe("DescribeInstances");
    expect(url.searchParams.get("DryRun")).toBe("true");
    expect(url.searchParams.get("Filter.1.Name")).toBe("instance-state-name");
    expect(url.searchParams.get("Filter.1.Value.1")).toBe("running");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<X/>"));
    const client = new Ec2Client({ fetch });

    await expect(callTool("POST_AllocateHosts", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
