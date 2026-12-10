import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SsmIncidentsApiError,
  SsmIncidentsClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://ssm-incidents.us-east-1.amazonaws.com";
const INCIDENT_ARN = "arn:aws:ssm-incidents:us-east-1:123456789012:incident-record/my-plan/abc";
const PLAN_ARN = "arn:aws:ssm-incidents:us-east-1:123456789012:response-plan/my-plan";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(
      splitTemplate("/getTimelineEvent#eventId&incidentRecordArn").fragmentKeys
    ).toEqual(["eventId", "incidentRecordArn"]);
    expect(splitTemplate("/startIncident")).toEqual({ path: "/startIncident", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: PLAN_ARN })).toBe(
      `/tags/${encodeURIComponent(PLAN_ARN)}`
    );
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing required path/);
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
    expect(appendQuery("/listResponsePlans", { nextToken: undefined, maxResults: undefined })).toBe(
      "/listResponsePlans"
    );
    expect(appendQuery("/listResponsePlans", { maxResults: 5 })).toBe(
      "/listResponsePlans?maxResults=5"
    );
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/startIncident")).toBe(`${BASE}/startIncident`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SsmIncidentsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/startIncident")).toBe(`${BASE}/startIncident`);
    expect(new SsmIncidentsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ssm-incidents.eu-west-1.amazonaws.com/"
    );
  });

  test("getResponsePlan GETs the templated path with arn in the query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ arn: PLAN_ARN, name: "my-plan", incidentTemplate: { impact: 3, title: "t" } })
    );
    const client = new SsmIncidentsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getResponsePlan({ arn: PLAN_ARN });

    expect(res.name).toBe("my-plan");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/getResponsePlan?arn=${encodeURIComponent(PLAN_ARN)}`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("startIncident POSTs the JSON body and returns the incident ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ incidentRecordArn: INCIDENT_ARN }));
    const client = new SsmIncidentsClient({ fetch });

    const res = await client.startIncident({ responsePlanArn: PLAN_ARN, impact: 2, title: "outage" });

    expect(res.incidentRecordArn).toBe(INCIDENT_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/startIncident`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.responsePlanArn).toBe(PLAN_ARN);
    expect(sent.impact).toBe(2);
    expect(sent.title).toBe("outage");
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsmIncidentsClient({ fetch });

    await client.untagResource({ resourceArn: PLAN_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(PLAN_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("getTimelineEvent sends both fragment query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ event: { eventId: "e1" } }));
    const client = new SsmIncidentsClient({ fetch });

    await client.getTimelineEvent({ eventId: "e1", incidentRecordArn: INCIDENT_ARN });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/getTimelineEvent");
    expect(url.searchParams.get("eventId")).toBe("e1");
    expect(url.searchParams.get("incidentRecordArn")).toBe(INCIDENT_ARN);
  });

  test("deleteReplicationSet requires the arn query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsmIncidentsClient({ fetch });

    await client.deleteReplicationSet({ arn: PLAN_ARN });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/deleteReplicationSet");
    expect(url.searchParams.get("arn")).toBe(PLAN_ARN);
  });

  test("listResponsePlans forwards pagination in both query and body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ responsePlanSummaries: [{ arn: PLAN_ARN, name: "my-plan" }], nextToken: "t2" })
    );
    const client = new SsmIncidentsClient({ fetch });

    const res = await client.listResponsePlans({ maxResults: 10 }, { maxResults: 10 });

    expect(res).toBeDefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/listResponsePlans?maxResults=10`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ maxResults: 10 });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ responsePlanSummaries: [] });
    });
    const client = new SsmIncidentsClient({ fetch, maxRetries: 2 });

    const res = await client.listResponsePlans();

    expect(res).toEqual({ responsePlanSummaries: [] });
    expect(calls).toHaveLength(2);
  });

  test("throws SsmIncidentsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new SsmIncidentsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteResponsePlan({ arn: PLAN_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SsmIncidentsApiError);
    const apiError = caught as SsmIncidentsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SsmIncidentsClient({ fetch, maxRetries: 1 });

    await expect(client.getIncidentRecord({ arn: INCIDENT_ARN })).rejects.toBeInstanceOf(
      SsmIncidentsApiError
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
    const client = new SsmIncidentsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listReplicationSets()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, { resourceArn: PLAN_ARN });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 29 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(29);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("GetResponsePlan")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetResponsePlan")?.inputSchema.safeParse({ arn: PLAN_ARN }).success).toBe(true);
    expect(findTool("GetResponsePlan")?.inputSchema.safeParse({ arn: "not-an-arn" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: PLAN_ARN, tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new SsmIncidentsClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: PLAN_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(PLAN_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsmIncidentsClient({ fetch });

    await expect(callTool("StartIncident", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
