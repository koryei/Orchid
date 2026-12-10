import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MwaaApiError,
  MwaaClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/http";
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

const BASE = "https://airflow.us-east-1.amazonaws.com";
const ENV_NAME = "MyMWAAEnvironment";
const ARN = "arn:aws:airflow:us-east-1:123456789012:environment/MyMWAAEnvironment";

describe("MwaaClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/environments")).toBe(`${BASE}/environments`);
    expect(new MwaaClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://airflow.eu-west-1.amazonaws.com/"
    );
  });

  test("getEnvironment GETs the environment path without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Environment: { Name: ENV_NAME, Arn: ARN, Status: "AVAILABLE" } })
    );
    const client = new MwaaClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getEnvironment(ENV_NAME);

    expect(res.Environment?.Name).toBe(ENV_NAME);
    expect(res.Environment?.Status).toBe("AVAILABLE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/environments/${ENV_NAME}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("createEnvironment PUTs the required body and returns the environment ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: ARN }));
    const client = new MwaaClient({ fetch });

    const res = await client.createEnvironment(ENV_NAME, {
      DagS3Path: "dags",
      ExecutionRoleArn: "arn:aws:iam::123456789012:role/my-execution-role",
      NetworkConfiguration: { SubnetIds: ["subnet-a", "subnet-b"], SecurityGroupIds: ["sg-1"] },
      SourceBucketArn: "arn:aws:s3:::my-airflow-bucket",
      MaxWorkers: 20,
      WebserverAccessMode: "PUBLIC_ONLY",
    });

    expect(res.Arn).toBe(ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/environments/${ENV_NAME}`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DagS3Path).toBe("dags");
    expect(sent.MaxWorkers).toBe(20);
    expect(sent.WebserverAccessMode).toBe("PUBLIC_ONLY");
    expect(sent.NetworkConfiguration).toEqual({
      SubnetIds: ["subnet-a", "subnet-b"],
      SecurityGroupIds: ["sg-1"],
    });
  });

  test("updateEnvironment PATCHes the partial body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: ARN }));
    const client = new MwaaClient({ fetch });

    const res = await client.updateEnvironment(ENV_NAME, {
      MinWorkers: 2,
      NetworkConfiguration: { SecurityGroupIds: ["sg-2"] },
    });

    expect(res.Arn).toBe(ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/environments/${ENV_NAME}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      MinWorkers: 2,
      NetworkConfiguration: { SecurityGroupIds: ["sg-2"] },
    });
  });

  test("deleteEnvironment DELETEs and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MwaaClient({ fetch });

    const res = await client.deleteEnvironment(ENV_NAME);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/environments/${ENV_NAME}`);
  });

  test("listEnvironments keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Environments: ["env-a", "env-b"], NextToken: "t2" })
    );
    const client = new MwaaClient({ fetch });

    const res = await client.listEnvironments({ MaxResults: 5, NextToken: "t1" });

    expect(res.Environments).toEqual(["env-a", "env-b"]);
    expect(res.NextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/environments?MaxResults=5&NextToken=t1`);
  });

  test("createCliToken POSTs to the clitoken path with no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CliToken: "cli-token", WebServerHostname: "abc.airflow.amazonaws.com" })
    );
    const client = new MwaaClient({ fetch });

    const res = await client.createCliToken(ENV_NAME);

    expect(res.CliToken).toBe("cli-token");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/clitoken/${ENV_NAME}`);
    expect(call.body).toBeUndefined();
  });

  test("createWebLoginToken POSTs to the webtoken path", async () => {
    const { fetch, calls } = mockFetch(() => json({ WebToken: "web-token" }));
    const client = new MwaaClient({ fetch });

    const res = await client.createWebLoginToken(ENV_NAME);

    expect(res.WebToken).toBe("web-token");
    expect(callAt(calls, 0).url).toBe(`${BASE}/webtoken/${ENV_NAME}`);
    expect(callAt(calls, 0).method).toBe("POST");
  });

  test("publishMetrics POSTs metric data to the environment metrics path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MwaaClient({ fetch });

    await client.publishMetrics(ENV_NAME, {
      MetricData: [
        { MetricName: "QueuedTasks", Timestamp: "2024-01-01T00:00:00Z", Value: 3, Unit: "Count" },
      ],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/metrics/environments/${ENV_NAME}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      MetricData: [
        { MetricName: "QueuedTasks", Timestamp: "2024-01-01T00:00:00Z", Value: 3, Unit: "Count" },
      ],
    });
  });

  test("tagResource POSTs the tag map to the resource ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MwaaClient({ fetch });

    await client.tagResource(ARN, { Tags: { Environment: "Staging" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { Environment: "Staging" } });
  });

  test("listTagsForResource GETs the tags path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { Environment: "Staging" } }));
    const client = new MwaaClient({ fetch });

    const res = await client.listTagsForResource(ARN);

    expect(res.Tags?.Environment).toBe("Staging");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
  });

  test("untagResource repeats the array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MwaaClient({ fetch });

    await client.untagResource(ARN, ["Environment", "Team"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["Environment", "Team"]);
    expect(url.hash).toBe("#tagKeys");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Environment: { Name: ENV_NAME } });
    });
    const client = new MwaaClient({ fetch, maxRetries: 2 });

    const res = await client.getEnvironment(ENV_NAME);

    expect(res.Environment?.Name).toBe(ENV_NAME);
    expect(calls).toHaveLength(2);
  });

  test("throws MwaaApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new MwaaClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteEnvironment(ENV_NAME);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MwaaApiError);
    const apiError = caught as MwaaApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MwaaClient({ fetch, maxRetries: 1 });

    await expect(client.listEnvironments()).rejects.toBeInstanceOf(MwaaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MwaaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getEnvironment(ENV_NAME)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MwaaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createCliToken(ENV_NAME)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/environments")).toBe(`${BASE}/environments`);
  });

  test("path parameters are encoded so they cannot escape their segment", () => {
    const client = createClient();
    const url = new URL(client.buildUrl(`/environments/${encodeURIComponent("../../admin")}`));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/environments/..%2F..%2Fadmin");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/environments", { a: undefined })).toBe("/environments");
    expect(appendQuery("/environments", { a: "1" })).toBe("/environments?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { keys: ["a", "b"] })).toBe("/p?keys=a&keys=b");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, "x").replace(/#.*$/, "");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 11 unique operations covering all OpenAPI methods", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(11);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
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

  test("tool names are unique and match their operationId", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    const operationIds = new Set<string>(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const name of names) {
      expect(operationIds.has(name)).toBe(true);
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
    expect(findTool("GetEnvironment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetEnvironment")?.inputSchema.safeParse({ Name: ENV_NAME }).success).toBe(true);
    expect(findTool("ListEnvironments")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ ResourceArn: ARN, tagKeys: [] }).success
    ).toBe(true);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ ResourceArn: "not-an-arn", tagKeys: ["a"] })
        .success
    ).toBe(false);
    expect(findTool("CreateEnvironment")?.inputSchema.safeParse({ Name: ENV_NAME }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { Team: "platform" } }));
    const client = new MwaaClient({ fetch });

    const res = await callTool("ListTagsForResource", { ResourceArn: ARN }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.Team).toBe("platform");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MwaaClient({ fetch });

    await expect(callTool("GetEnvironment", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("CreateEnvironment handler assembles the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: ARN }));
    const client = new MwaaClient({ fetch });

    await callTool(
      "CreateEnvironment",
      {
        Name: ENV_NAME,
        DagS3Path: "dags",
        ExecutionRoleArn: "arn:aws:iam::123456789012:role/exec",
        NetworkConfiguration: { SubnetIds: ["subnet-a", "subnet-b"] },
        SourceBucketArn: "arn:aws:s3:::my-bucket",
        LoggingConfiguration: { TaskLogs: { Enabled: true, LogLevel: "INFO" } },
        Tags: { Environment: "Staging" },
      },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DagS3Path).toBe("dags");
    expect(sent.NetworkConfiguration).toEqual({ SubnetIds: ["subnet-a", "subnet-b"] });
    expect(sent.LoggingConfiguration).toEqual({ TaskLogs: { Enabled: true, LogLevel: "INFO" } });
    expect(sent.Tags).toEqual({ Environment: "Staging" });
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
