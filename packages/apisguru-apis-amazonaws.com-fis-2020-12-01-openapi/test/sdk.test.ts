import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FisApiError,
  FisClient,
  SDK_ENDPOINTS,
  buildRequestUrl,
  createClient,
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

const BASE = "https://fis.us-east-1.amazonaws.com";
const TEMPLATE_ID = "EXT123AbCdEfGhIjK";
const EXPERIMENT_ID = "EXP123AbCdEfGhIjK";
const ACTION_ID = "aws:ec2:stop-instances";
const RESOURCE_TYPE = "aws:ec2:instance";
const RESOURCE_ARN = "arn:aws:fis:us-east-1:123456789012:experiment-template/EXT123AbCdEfGhIjK";
const ROLE_ARN = "arn:aws:iam::123456789012:role/FISExperimentRole";
const CLIENT_TOKEN = "9d1f4d1c-6f0b-4d0b-a2f8-6d8c2c4f8f11";

describe("FisClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new FisClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://fis.eu-west-1.amazonaws.com/"
    );
  });

  test("getExperimentTemplate GETs the templated path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ experimentTemplate: { id: TEMPLATE_ID } })
    );
    const client = new FisClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.getExperimentTemplate(TEMPLATE_ID);

    expect(res.experimentTemplate?.id).toBe(TEMPLATE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/experimentTemplates/${TEMPLATE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBeUndefined();
  });

  test("createExperimentTemplate POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ experimentTemplate: { id: TEMPLATE_ID, description: "chaos" } })
    );
    const client = new FisClient({ fetch });

    const res = await client.createExperimentTemplate({
      clientToken: CLIENT_TOKEN,
      description: "chaos",
      stopConditions: [{ source: "none" }],
      actions: { stop: { actionId: ACTION_ID } },
      roleArn: ROLE_ARN,
    });

    expect(res.experimentTemplate?.description).toBe("chaos");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/experimentTemplates`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clientToken).toBe(CLIENT_TOKEN);
    expect(sent.roleArn).toBe(ROLE_ARN);
    expect((sent.actions as JsonObject).stop).toEqual({ actionId: ACTION_ID });
  });

  test("updateExperimentTemplate PATCHes the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json({ experimentTemplate: { id: TEMPLATE_ID } }));
    const client = new FisClient({ fetch });

    await client.updateExperimentTemplate(TEMPLATE_ID, { description: "updated" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/experimentTemplates/${TEMPLATE_ID}`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).description).toBe("updated");
  });

  test("listExperiments forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ experiments: [], nextToken: "t2" }));
    const client = new FisClient({ fetch });

    const res = await client.listExperiments({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/experiments?maxResults=10&nextToken=t1`);
    expect(call.method).toBe("GET");
  });

  test("listTagsForResource encodes the ARN in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new FisClient({ fetch });

    await client.listTagsForResource(RESOURCE_ARN);

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("untagResource DELETEs with repeated tagKeys query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new FisClient({ fetch });

    await client.untagResource(RESOURCE_ARN, ["env", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "owner"]);
  });

  test("stopExperiment DELETEs the experiment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ experiment: { id: EXPERIMENT_ID } }));
    const client = new FisClient({ fetch });

    const res = await client.stopExperiment(EXPERIMENT_ID);

    expect(res.experiment?.id).toBe(EXPERIMENT_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/experiments/${EXPERIMENT_ID}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ action: { id: ACTION_ID } });
    });
    const client = new FisClient({ fetch, maxRetries: 2 });

    const res = await client.getAction(ACTION_ID);

    expect(res.action?.id).toBe(ACTION_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws FisApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new FisClient({ fetch });

    let caught: unknown;
    try {
      await client.getExperiment(EXPERIMENT_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FisApiError);
    const apiError = caught as FisApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FisClient({ fetch, maxRetries: 1 });

    await expect(client.listActions()).rejects.toBeInstanceOf(FisApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FisClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listTargetResourceTypes()).rejects.toThrow();
  });

  test("signer can add authentication headers to every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const seen: string[] = [];
    const client = new FisClient({
      fetch,
      signer: ({ method, url }) => {
        seen.push(`${method} ${url}`);
        return { Authorization: "AWS4-HMAC-SHA256 Credential=test" };
      },
    });

    await client.listActions();

    expect(seen).toEqual([`GET ${BASE}/actions`]);
    expect(callAt(calls, 0).headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "//evil.example.com" })).toBe(
      `${BASE}/tags/%2F%2Fevil.example.com`
    );
    expect(() => buildRequestUrl(BASE, "/tags/{resourceArn}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const pathParams = { resourceArn: RESOURCE_ARN, id: TEMPLATE_ID, resourceType: RESOURCE_TYPE };
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path, pathParams));
      expect(url.origin).toBe(BASE);
      const literalPrefix = endpoint.path.split("{")[0] ?? "";
      expect(url.pathname.startsWith(literalPrefix)).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 16 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    expect(keys.has("POST /experimentTemplates")).toBe(true);
    expect(keys.has("PATCH /experimentTemplates/{id}")).toBe(true);
    expect(keys.has("DELETE /experiments/{id}")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}")).toBe(true);
    expect(keys.has("GET /targetResourceTypes/{resourceType}")).toBe(true);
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
    expect(findTool("GetExperimentTemplate")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetExperimentTemplate")?.inputSchema.safeParse({ id: TEMPLATE_ID }).success
    ).toBe(true);
    expect(findTool("ListExperiments")?.inputSchema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(findTool("ListExperiments")?.inputSchema.safeParse({ maxResults: 101 }).success).toBe(
      false
    );
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ targetResourceType: { resourceType: RESOURCE_TYPE } }));
    const client = new FisClient({ fetch });

    const res = await callTool("GetTargetResourceType", { resourceType: RESOURCE_TYPE }, client);

    expect((res as JsonObject).targetResourceType).toEqual({ resourceType: RESOURCE_TYPE });
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/targetResourceTypes/${encodeURIComponent(RESOURCE_TYPE)}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FisClient({ fetch });

    await expect(callTool("GetExperiment", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("start experiment tool round-trips through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ experiment: { id: EXPERIMENT_ID } }));
    const client = new FisClient({ fetch });

    await callTool(
      "StartExperiment",
      { clientToken: CLIENT_TOKEN, experimentTemplateId: TEMPLATE_ID },
      client
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/experiments`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.experimentTemplateId).toBe(TEMPLATE_ID);
    expect(sent.clientToken).toBe(CLIENT_TOKEN);
  });

  test("update template tool forwards only provided fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ experimentTemplate: { id: TEMPLATE_ID } }));
    const client = new FisClient({ fetch });

    await callTool(
      "UpdateExperimentTemplate",
      { id: TEMPLATE_ID, description: "patched" },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ description: "patched" });
  });
});
