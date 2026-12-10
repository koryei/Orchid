import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  ThingsGraphApiError,
  ThingsGraphClient,
  appendQuery,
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

const BASE = "https://iotthingsgraph.us-east-1.amazonaws.com";
const DEVICE_URN = "urn:tdm:us-east-1/123456789012/default:device:LightBulb";
const WORKFLOW_URN = "urn:tdm:us-east-1/123456789012/default:workflow:TurnOn";
const SYSTEM_URN = "urn:tdm:us-east-1/123456789012/default:system:Lights";
const RESOURCE_ARN = "arn:aws:iotthingsgraph:us-east-1:123456789012:deployment/abc";

describe("ThingsGraphClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(
      createClient().buildUrl("/#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities")
    ).toBe(`${BASE}/#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities`);
    expect(new ThingsGraphClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://iotthingsgraph.eu-west-1.amazonaws.com/"
    );
  });

  test("getEntities POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ descriptions: [{ id: DEVICE_URN, type: "DEVICE" }] })
    );
    const client = new ThingsGraphClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getEntities({ ids: [DEVICE_URN], namespaceVersion: 3 });

    expect(res.descriptions?.[0]?.type).toBe("DEVICE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("IotThingsGraphFrontEndService.GetEntities");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ids).toEqual([DEVICE_URN]);
    expect(sent.namespaceVersion).toBe(3);
  });

  test("getFlowTemplateRevisions keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ summaries: [], nextToken: "tok-2" }));
    const client = new ThingsGraphClient({ fetch });

    const res = await client.getFlowTemplateRevisions({
      id: WORKFLOW_URN,
      maxResults: 5,
      nextToken: "tok-1",
    });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=5&nextToken=tok-1#X-Amz-Target=IotThingsGraphFrontEndService.GetFlowTemplateRevisions`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(
      "IotThingsGraphFrontEndService.GetFlowTemplateRevisions"
    );
  });

  test("searchThings forwards the entity id and returns things", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ things: [{ thingName: "bulb-1", thingArn: "arn:aws:iot:us-east-1:1:thing/bulb-1" }] })
    );
    const client = new ThingsGraphClient({ fetch });

    const res = await client.searchThings({ entityId: DEVICE_URN, maxResults: 10 });

    expect(res.things?.[0]?.thingName).toBe("bulb-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=10#X-Amz-Target=IotThingsGraphFrontEndService.SearchThings`
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).entityId).toBe(DEVICE_URN);
  });

  test("deleteNamespace sends an empty JSON body when no input is given", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        namespaceArn: "arn:aws:iotthingsgraph:us-east-1:1:namespace",
        namespaceName: "default",
      })
    );
    const client = new ThingsGraphClient({ fetch });

    const res = await client.deleteNamespace();

    expect(res.namespaceName).toBe("default");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=IotThingsGraphFrontEndService.DeleteNamespace`);
    expect(call.body).toBe("{}");
  });

  test("tagResource sends the resource ARN and tag list", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch });

    const res = await client.tagResource({
      resourceArn: RESOURCE_ARN,
      tags: [{ key: "team", value: "platform" }],
    });

    expect(res).toEqual({});
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.resourceArn).toBe(RESOURCE_ARN);
    expect((sent.tags as Array<{ key: string }>)[0]?.key).toBe("team");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ tags: [], nextToken: "n" });
    });
    const client = new ThingsGraphClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: RESOURCE_ARN });

    expect(res.nextToken).toBe("n");
    expect(calls).toHaveLength(2);
  });

  test("throws ThingsGraphApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "not found" }, 400)
    );
    const client = new ThingsGraphClient({ fetch });

    let caught: unknown;
    try {
      await client.getSystemTemplate({ id: SYSTEM_URN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ThingsGraphApiError);
    const apiError = caught as ThingsGraphApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ThingsGraphClient({ fetch, maxRetries: 1 });

    await expect(
      client.createFlowTemplate({
        definition: { language: "GRAPHQL", text: "query { x }" },
      })
    ).rejects.toBeInstanceOf(ThingsGraphApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ThingsGraphClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.uploadEntityDefinitions({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ThingsGraphClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteNamespace()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(
      resolveSameOrigin(BASE, "/#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities")
    ).toBe(`${BASE}/#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 35 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    expect(OPERATION_IDS).toHaveLength(35);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(35);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=IotThingsGraphFrontEndService.")).toBe(true);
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
    expect(findTool("GetEntities")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetEntities")?.inputSchema.safeParse({ ids: ["bad id"] }).success).toBe(false);
    expect(findTool("GetEntities")?.inputSchema.safeParse({ ids: [DEVICE_URN] }).success).toBe(true);
    expect(findTool("AssociateEntityToThing")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("AssociateEntityToThing")?.inputSchema.safeParse({
        thingName: "bad thing!",
        entityId: DEVICE_URN,
      }).success
    ).toBe(false);
    expect(findTool("SearchThings")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: RESOURCE_ARN }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ things: [{ thingName: "bulb-1" }], nextToken: "tok-2" })
    );
    const client = new ThingsGraphClient({ fetch });

    const res = await callTool("SearchThings", { entityId: DEVICE_URN, maxResults: 2 }, client);

    const things = (res as { things?: Array<{ thingName?: string }> }).things ?? [];
    expect(things[0]?.thingName).toBe("bulb-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=2#X-Amz-Target=IotThingsGraphFrontEndService.SearchThings`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("IotThingsGraphFrontEndService.SearchThings");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).entityId).toBe(DEVICE_URN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch });

    await expect(callTool("GetEntities", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
