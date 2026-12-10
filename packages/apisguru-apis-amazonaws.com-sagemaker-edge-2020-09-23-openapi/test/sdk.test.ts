import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SageMakerEdgeApiError,
  SageMakerEdgeClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://edge.sagemaker.us-east-1.amazonaws.com";

describe("SageMakerEdgeClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/GetDeployments")).toBe(`${BASE}/GetDeployments`);
    expect(new SageMakerEdgeClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://edge.sagemaker.eu-west-1.amazonaws.com/"
    );
  });

  test("getDeviceRegistration POSTs JSON and returns the parsed payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DeviceRegistration: "registered", CacheTTL: "60" })
    );
    const client = new SageMakerEdgeClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getDeviceRegistration({
      DeviceName: "device-1",
      DeviceFleetName: "fleet-1",
    });

    expect(res.DeviceRegistration).toBe("registered");
    expect(res.CacheTTL).toBe("60");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/GetDeviceRegistration`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "SageMakerEdgeManager.GetDeviceRegistration"
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DeviceName).toBe("device-1");
    expect(sent.DeviceFleetName).toBe("fleet-1");
  });

  test("getDeployments returns the active deployments", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Deployments: [
          {
            DeploymentName: "deploy-1",
            Type: "Model",
            FailureHandlingPolicy: "DO_NOTHING",
            Definitions: [{ ModelHandle: "h1", State: "DEPLOY" }],
          },
        ],
      })
    );
    const client = new SageMakerEdgeClient({ fetch });

    const res = await client.getDeployments({ DeviceName: "d1", DeviceFleetName: "f1" });

    expect(res.Deployments?.[0]?.DeploymentName).toBe("deploy-1");
    expect(res.Deployments?.[0]?.Definitions?.[0]?.State).toBe("DEPLOY");
    expect(callAt(calls, 0).url).toBe(`${BASE}/GetDeployments`);
  });

  test("sendHeartbeat serializes metrics, models and deployment results", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new SageMakerEdgeClient({ fetch });

    const res = await client.sendHeartbeat({
      AgentVersion: "1.2.3",
      DeviceName: "d1",
      DeviceFleetName: "f1",
      AgentMetrics: [{ MetricName: "cpu", Value: 0.5, Dimension: "host" }],
      Models: [{ ModelName: "resnet", ModelVersion: "1" }],
      DeploymentResult: { DeploymentName: "dep", DeploymentModels: [{ Status: "SUCCESS" }] },
    });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/SendHeartbeat`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.AgentVersion).toBe("1.2.3");
    expect((sent.AgentMetrics as JsonObject[])[0]?.MetricName).toBe("cpu");
    expect((sent.DeploymentResult as JsonObject).DeploymentName).toBe("dep");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ DeviceRegistration: "ok" });
    });
    const client = new SageMakerEdgeClient({ fetch, maxRetries: 2 });

    const res = await client.getDeviceRegistration({ DeviceName: "d", DeviceFleetName: "f" });

    expect(res.DeviceRegistration).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("throws SageMakerEdgeApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "internal", __type: "InternalServiceException" }, 480)
    );
    const client = new SageMakerEdgeClient({ fetch });

    let caught: unknown;
    try {
      await client.getDeployments({ DeviceName: "d", DeviceFleetName: "f" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SageMakerEdgeApiError);
    const apiError = caught as SageMakerEdgeApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("internal");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SageMakerEdgeClient({ fetch, maxRetries: 1 });

    await expect(
      client.sendHeartbeat({ AgentVersion: "1", DeviceName: "d", DeviceFleetName: "f" })
    ).rejects.toBeInstanceOf(SageMakerEdgeApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerEdgeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.getDeployments({ DeviceName: "d", DeviceFleetName: "f" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerEdgeClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.sendHeartbeat({ AgentVersion: "1", DeviceName: "d", DeviceFleetName: "f" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/SendHeartbeat")).toBe(`${BASE}/SendHeartbeat`);
  });

  test("appendQuery keeps existing query strings and fragments intact", () => {
    expect(appendQuery("/GetDeployments", { a: undefined })).toBe("/GetDeployments");
    expect(appendQuery("/GetDeployments", { a: "1" })).toBe("/GetDeployments?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 3 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(3);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("GetDeployments")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetDeployments")?.inputSchema.safeParse({
        DeviceName: "d1",
        DeviceFleetName: "f1",
      }).success
    ).toBe(true);
    expect(
      findTool("GetDeployments")?.inputSchema.safeParse({
        DeviceName: "-bad",
        DeviceFleetName: "f1",
      }).success
    ).toBe(false);
    expect(findTool("SendHeartbeat")?.inputSchema.safeParse({ AgentVersion: "1" }).success).toBe(
      false
    );
    expect(
      findTool("SendHeartbeat")?.inputSchema.safeParse({
        AgentVersion: "1.0.0",
        DeviceName: "d1",
        DeviceFleetName: "f1",
        Models: [{ ModelName: "ab" }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ DeviceRegistration: "registered" }));
    const client = new SageMakerEdgeClient({ fetch });

    const res = await callTool(
      "GetDeviceRegistration",
      { DeviceName: "d1", DeviceFleetName: "f1" },
      client
    );

    expect((res as { DeviceRegistration?: string }).DeviceRegistration).toBe("registered");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/GetDeviceRegistration`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerEdgeClient({ fetch });

    await expect(callTool("GetDeployments", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
