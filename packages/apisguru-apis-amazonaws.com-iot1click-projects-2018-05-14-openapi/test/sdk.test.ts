import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  Iot1ClickProjectsApiError,
  Iot1ClickProjectsClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://projects.iot1click.us-east-1.amazonaws.com";
const ARN = "arn:aws:iot1click:us-east-1:123456789012:projects/my-project";
const ARN_SEGMENT = encodeURIComponent(ARN);

describe("Iot1ClickProjectsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/projects")).toBe(`${BASE}/projects`);
    expect(new Iot1ClickProjectsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://projects.iot1click.eu-west-1.amazonaws.com/"
    );
  });

  test("createProject POSTs the project body with template and tags", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Iot1ClickProjectsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    await client.createProject({
      projectName: "my-project",
      description: "demo",
      placementTemplate: { deviceTemplates: { button: { deviceType: "button" } } },
      tags: { env: "test" },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/projects`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      projectName: "my-project",
      description: "demo",
      placementTemplate: { deviceTemplates: { button: { deviceType: "button" } } },
      tags: { env: "test" },
    });
  });

  test("listProjects GETs /projects with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ projects: [{ projectName: "p-1", createdDate: "2020-01-01T00:00:00Z" }], nextToken: "n" })
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    const res = await client.listProjects({ nextToken: "tok", maxResults: 25 });

    expect(res.projects?.[0]?.projectName).toBe("p-1");
    expect(res.nextToken).toBe("n");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/projects?nextToken=tok&maxResults=25`);
    expect(call.body).toBeUndefined();
  });

  test("describeProject and updateProject target the project path", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "GET"
        ? json({ project: { projectName: "my-project", createdDate: "t0", updatedDate: "t1" } })
        : json({})
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    const described = await client.describeProject({ projectName: "my-project" });
    expect(described.project?.projectName).toBe("my-project");

    await client.updateProject({ projectName: "my-project", description: "updated" });

    const get = callAt(calls, 0);
    const put = callAt(calls, 1);
    expect(get.method).toBe("GET");
    expect(get.url).toBe(`${BASE}/projects/my-project`);
    expect(put.method).toBe("PUT");
    expect(put.url).toBe(`${BASE}/projects/my-project`);
    expect(JSON.parse(put.body ?? "{}")).toEqual({ description: "updated" });
  });

  test("associateDeviceWithPlacement PUTs the deviceId to the device template path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Iot1ClickProjectsClient({ fetch });

    await client.associateDeviceWithPlacement({
      projectName: "my-project",
      placementName: "pl-1",
      deviceTemplateName: "button",
      deviceId: "abcd1234",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/projects/my-project/placements/pl-1/devices/button`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ deviceId: "abcd1234" });
  });

  test("disassociateDeviceFromPlacement DELETEs without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Iot1ClickProjectsClient({ fetch });

    await client.disassociateDeviceFromPlacement({
      projectName: "my-project",
      placementName: "pl-1",
      deviceTemplateName: "button",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/projects/my-project/placements/pl-1/devices/button`);
    expect(call.body).toBeUndefined();
  });

  test("createPlacement, describePlacement and updatePlacement share the placement path", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "GET"
        ? json({ placement: { projectName: "my-project", placementName: "pl-1", attributes: {} } })
        : json({})
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    await client.createPlacement({
      projectName: "my-project",
      placementName: "pl-1",
      attributes: { room: "lobby" },
    });
    const described = await client.describePlacement({
      projectName: "my-project",
      placementName: "pl-1",
    });
    await client.updatePlacement({
      projectName: "my-project",
      placementName: "pl-1",
      attributes: { room: "" },
    });

    expect(described.placement?.placementName).toBe("pl-1");
    const post = callAt(calls, 0);
    expect(post.method).toBe("POST");
    expect(post.url).toBe(`${BASE}/projects/my-project/placements`);
    expect(JSON.parse(post.body ?? "{}")).toEqual({
      placementName: "pl-1",
      attributes: { room: "lobby" },
    });
    const get = callAt(calls, 1);
    expect(get.method).toBe("GET");
    expect(get.url).toBe(`${BASE}/projects/my-project/placements/pl-1`);
    const put = callAt(calls, 2);
    expect(put.method).toBe("PUT");
    expect(JSON.parse(put.body ?? "{}")).toEqual({ attributes: { room: "" } });
  });

  test("listPlacements and getDevicesInPlacement return collections", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/devices")
        ? json({ devices: { button: "abcd1234" } })
        : json({ placements: [{ projectName: "p", placementName: "pl", createdDate: "a", updatedDate: "b" }] })
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    const placements = await client.listPlacements({ projectName: "my-project", maxResults: 5 });
    const devices = await client.getDevicesInPlacement({
      projectName: "my-project",
      placementName: "pl-1",
    });

    expect(placements.placements?.[0]?.placementName).toBe("pl");
    expect(devices.devices?.button).toBe("abcd1234");
    expect(callAt(calls, 0).url).toBe(`${BASE}/projects/my-project/placements?maxResults=5`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/projects/my-project/placements/pl-1/devices`);
  });

  test("deletePlacement and deleteProject issue DELETE requests", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Iot1ClickProjectsClient({ fetch });

    await client.deletePlacement({ projectName: "my-project", placementName: "pl-1" });
    await client.deleteProject({ projectName: "my-project" });

    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/projects/my-project/placements/pl-1`);
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(callAt(calls, 1).url).toBe(`${BASE}/projects/my-project`);
  });

  test("tag helpers hit the tags resource path and repeat tagKeys", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "GET" ? json({ tags: { env: "test" } }) : json({})
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    const listed = await client.listTagsForResource({ resourceArn: ARN });
    await client.tagResource({ resourceArn: ARN, tags: { env: "prod" } });
    await client.untagResource({ resourceArn: ARN, tagKeys: ["env", "team"] });

    expect(listed.tags?.env).toBe("test");
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${ARN_SEGMENT}`);
    const post = callAt(calls, 1);
    expect(post.method).toBe("POST");
    expect(post.url).toBe(`${BASE}/tags/${ARN_SEGMENT}`);
    expect(JSON.parse(post.body ?? "{}")).toEqual({ tags: { env: "prod" } });
    const del = callAt(calls, 2);
    expect(del.method).toBe("DELETE");
    expect(del.url).toBe(`${BASE}/tags/${ARN_SEGMENT}?tagKeys=env&tagKeys=team`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ projects: [] });
    });
    const client = new Iot1ClickProjectsClient({ fetch, maxRetries: 2 });

    const res = await client.listProjects();

    expect(res.projects).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws Iot1ClickProjectsApiError with the parsed body on a non-retryable 481", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad request" }, 481)
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    let caught: unknown;
    try {
      await client.describeProject({ projectName: "my-project" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Iot1ClickProjectsApiError);
    const apiError = caught as Iot1ClickProjectsApiError;
    expect(apiError.status).toBe(481);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new Iot1ClickProjectsClient({ fetch, maxRetries: 1 });

    await expect(client.listProjects()).rejects.toBeInstanceOf(Iot1ClickProjectsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Iot1ClickProjectsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listProjects()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Iot1ClickProjectsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.listProjects()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/projects")).toBe(`${BASE}/projects`);
  });

  test("every SDK endpoint path is dispatchable once placeholders are filled", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = expandPath(endpoint.path, {
        projectName: "my-project",
        placementName: "pl-1",
        deviceTemplateName: "button",
        resourceArn: ARN,
      });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(/^\/(projects|tags)(\/|$)/.test(url.pathname)).toBe(true);
    }
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/projects/{projectName}", { projectName: "a b" })).toBe("/projects/a%20b");
    expect(() => expandPath("/projects/{projectName}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/projects/{projectName}", { projectName: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values, repeats arrays and preserves fragments", () => {
    expect(appendQuery("/projects", { a: undefined })).toBe("/projects");
    expect(appendQuery("/projects", { a: false })).toBe("/projects?a=false");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all sixteen OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    expect(keys.has("PUT /projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}")).toBe(true);
    expect(keys.has("DELETE /projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}")).toBe(true);
    expect(keys.has("POST /projects/{projectName}/placements")).toBe(true);
    expect(keys.has("GET /projects/{projectName}/placements")).toBe(true);
    expect(keys.has("POST /projects")).toBe(true);
    expect(keys.has("GET /projects")).toBe(true);
    expect(keys.has("DELETE /projects/{projectName}/placements/{placementName}")).toBe(true);
    expect(keys.has("GET /projects/{projectName}/placements/{placementName}")).toBe(true);
    expect(keys.has("PUT /projects/{projectName}/placements/{placementName}")).toBe(true);
    expect(keys.has("DELETE /projects/{projectName}")).toBe(true);
    expect(keys.has("GET /projects/{projectName}")).toBe(true);
    expect(keys.has("PUT /projects/{projectName}")).toBe(true);
    expect(keys.has("GET /projects/{projectName}/placements/{placementName}/devices")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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
    expect(findTool("DescribeProject")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeProject")?.inputSchema.safeParse({ projectName: "a b" }).success).toBe(
      false
    );
    expect(findTool("DescribeProject")?.inputSchema.safeParse({ projectName: "my-project" }).success).toBe(
      true
    );
    expect(findTool("ListProjects")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: ARN, tags: {} }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: ARN, tagKeys: [] }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: ARN, tagKeys: ["aws:reserved"] })
        .success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: ARN, tagKeys: ["env"] }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ project: { projectName: "my-project", createdDate: "t0", updatedDate: "t1" } })
    );
    const client = new Iot1ClickProjectsClient({ fetch });

    const res = await callTool("DescribeProject", { projectName: "my-project" }, client);

    const project = (res as { project?: { projectName?: string } }).project;
    expect(project?.projectName).toBe("my-project");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/projects/my-project`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Iot1ClickProjectsClient({ fetch });

    await expect(callTool("DeleteProject", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
