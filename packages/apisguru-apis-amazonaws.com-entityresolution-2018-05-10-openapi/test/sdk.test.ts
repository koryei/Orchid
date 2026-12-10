import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EntityResolutionApiError,
  EntityResolutionClient,
  SDK_ENDPOINTS,
  createClient,
  splitTemplate,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://entityresolution.us-east-1.amazonaws.com";
const SCHEMA_ARN = "arn:aws:entityresolution:us-east-1:123456789012:schemamapping/s1";

const workflowBody = {
  inputSourceConfig: [
    { inputSourceARN: "arn:aws:glue:us-east-1:123456789012:table/t1", schemaName: "s1" },
  ],
  outputSourceConfig: [
    { output: [{ name: "email" }], outputS3Path: "s3://bucket/out/" },
  ],
  resolutionTechniques: {
    resolutionType: "RULE_MATCHING" as const,
    ruleBasedProperties: {
      attributeMatchingModel: "ONE_TO_ONE" as const,
      rules: [{ matchingKeys: ["email"], ruleName: "r1" }],
    },
  },
  roleArn: "arn:aws:iam::123456789012:role/er",
};

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/matchingworkflows")).toEqual({
      path: "/matchingworkflows",
      fragmentKeys: [],
    });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/schemas/{schemaName}", { schemaName: "s1" })).toBe("/schemas/s1");
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/schemas/{schemaName}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("wf-1")).toBe("wf-1");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/schemas", { nextToken: undefined, maxResults: undefined })).toBe("/schemas");
    expect(appendQuery("/schemas", { maxResults: 5 })).toBe("/schemas?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0", { a: "1" })).toBe("/p?x=0&a=1");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/schemas")).toBe(`${BASE}/schemas`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("EntityResolutionClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/schemas")).toBe(`${BASE}/schemas`);
    expect(new EntityResolutionClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://entityresolution.eu-west-1.amazonaws.com/"
    );
  });

  test("getSchemaMapping GETs the templated path and returns the mapping", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ schemaName: "s1", schemaArn: SCHEMA_ARN, mappedInputFields: [] })
    );
    const client = new EntityResolutionClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getSchemaMapping({ schemaName: "s1" });

    expect(res.schemaName).toBe("s1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/schemas/s1`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createMatchingWorkflow POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...workflowBody, workflowName: "wf1", workflowArn: "arn:aws:entityresolution:us-east-1:1:matchingworkflow/wf1" })
    );
    const client = new EntityResolutionClient({ fetch });

    const res = await client.createMatchingWorkflow({ ...workflowBody, workflowName: "wf1" });

    expect(res.workflowName).toBe("wf1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/matchingworkflows`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.workflowName).toBe("wf1");
    expect(sent.roleArn).toBe(workflowBody.roleArn);
  });

  test("updateMatchingWorkflow PUTs the body to the named workflow", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...workflowBody, workflowName: "wf1" }));
    const client = new EntityResolutionClient({ fetch });

    await client.updateMatchingWorkflow({ ...workflowBody, workflowName: "wf1" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/matchingworkflows/wf1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.workflowName).toBeUndefined();
  });

  test("listMatchingJobs keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [{ jobId: "a".repeat(32) }], nextToken: "t2" }));
    const client = new EntityResolutionClient({ fetch });

    const res = await client.listMatchingJobs({ workflowName: "wf1", maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/matchingworkflows/wf1/jobs?maxResults=10&nextToken=t1`);
  });

  test("getMatchId POSTs the record to the matches endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ matchId: "m-1" }));
    const client = new EntityResolutionClient({ fetch });

    const res = await client.getMatchId({ workflowName: "wf1", record: { email: "a@b.c" } });

    expect(res.matchId).toBe("m-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/matchingworkflows/wf1/matches`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.record as JsonObject).email).toBe("a@b.c");
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EntityResolutionClient({ fetch });

    await client.untagResource({ resourceArn: SCHEMA_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(SCHEMA_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ schemaList: [] });
    });
    const client = new EntityResolutionClient({ fetch, maxRetries: 2 });

    const res = await client.listSchemaMappings();

    expect(res.schemaList).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws EntityResolutionApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new EntityResolutionClient({ fetch });

    let caught: unknown;
    try {
      await client.startMatchingJob({ workflowName: "wf1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EntityResolutionApiError);
    const apiError = caught as EntityResolutionApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new EntityResolutionClient({ fetch, maxRetries: 1 });

    await expect(client.getSchemaMapping({ schemaName: "s1" })).rejects.toBeInstanceOf(
      EntityResolutionApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        workflowName: "wf1",
        schemaName: "s1",
        jobId: "a".repeat(32),
        resourceArn: SCHEMA_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 16 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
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
    expect(findTool("GetSchemaMapping")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSchemaMapping")?.inputSchema.safeParse({ schemaName: "s1" }).success).toBe(
      true
    );
    expect(findTool("GetSchemaMapping")?.inputSchema.safeParse({ schemaName: "b ad" }).success).toBe(
      false
    );
    expect(
      findTool("GetMatchingJob")?.inputSchema.safeParse({ workflowName: "wf1", jobId: "nope" })
        .success
    ).toBe(false);
    expect(findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: SCHEMA_ARN }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new EntityResolutionClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: SCHEMA_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(SCHEMA_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EntityResolutionClient({ fetch });

    await expect(callTool("GetSchemaMapping", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
