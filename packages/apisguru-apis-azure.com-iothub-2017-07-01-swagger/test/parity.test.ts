import { describe, expect, test } from "bun:test";
import { IotHubClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { ENDPOINT_ROWS, pathParamNames, toolNameOf } from "../src/client";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  resourceName: "hub",
  certificateName: "cert1",
  eventHubEndpointName: "events",
  name: "cg",
  keyName: "key1",
  jobId: "job1",
};

function expectedPath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => encodeURIComponent(PATH_VALUES[key] ?? "value"));
}

function pathInput(template: string): Record<string, string> {
  const input: Record<string, string> = {};
  for (const name of pathParamNames(template)) {
    input[name] = PATH_VALUES[name] ?? "value";
  }
  return input;
}

/** Minimal valid body accepted by every body-bearing operation. */
const BODY_INPUTS: Readonly<Record<string, unknown>> = {
  IotHubResource_CheckNameAvailability: { Name: "hub" },
  IotHubResource_CreateOrUpdate: { location: "westus", sku: { name: "S1", capacity: 1 } },
  Certificates_CreateOrUpdate: { certificate: "pem" },
  Certificates_Verify: { certificate: "leaf-pem" },
  IotHubResource_ExportDevices: { ExportBlobContainerUri: "https://blob/out", ExcludeKeys: true },
  IotHubResource_ImportDevices: {
    InputBlobContainerUri: "https://blob/in",
    OutputBlobContainerUri: "https://blob/out",
  },
};

type Dispatch = (input?: Record<string, unknown>, options?: { signal?: AbortSignal }) => Promise<unknown>;

describe("endpoint table coverage", () => {
  test("every row is a unique operation exposed by the SDK manifest", () => {
    expect(ENDPOINT_ROWS).toHaveLength(26);
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(new Set(ENDPOINT_ROWS.map(([, path, operationId]) => `${operationId} ${path}`)).size).toBe(26);
    expect(new Set(ENDPOINT_ROWS.map(([, , , methodName]) => methodName)).size).toBe(26);
  });

  test("every SDK method sends its row's method and path", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotHubClient({ fetch });
    const surface = client as unknown as Record<string, Dispatch>;
    for (const [method, template, , methodName] of ENDPOINT_ROWS) {
      await surface[methodName]?.(pathInput(template));
      const call = calls[calls.length - 1];
      expect(call?.method).toBe(method);
      expect(new URL(call?.url ?? "").pathname).toBe(expectedPath(template));
    }
    expect(calls).toHaveLength(ENDPOINT_ROWS.length);
  });

  test("api-version defaults, overrides and body travel with the request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotHubClient({ fetch, apiVersion: "2020-01-01" });
    await client.get({ subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
    await client.get({ subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub", apiVersion: "2017-07-01" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2017-07-01");
    await client.createOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
      ifMatch: "etag-9",
      body: { location: "westus" },
    });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(calls[2]?.method).toBe("PUT");
  });
});

describe("MCP catalogue coverage", () => {
  test("every row becomes exactly one strict tool", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_ROWS.length);
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual(ENDPOINT_ROWS.map(([, , operationId]) => toolNameOf(operationId)));
  });

  test("every tool rejects a missing path parameter and unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      const names = pathParamNames(tool.path);
      const input = pathInput(tool.path);
      const first = names[0];
      if (first !== undefined) {
        const missing: Record<string, string> = { ...input };
        delete missing[first];
        expect(tool.inputSchema.safeParse(missing).success).toBe(false);
      }
      expect(tool.inputSchema.safeParse({ ...input, unexpectedKey: 1 }).success).toBe(false);
    }
  });

  test("every tool accepts its path parameters once a valid body is supplied", () => {
    for (const tool of MCP_TOOLS) {
      const body = BODY_INPUTS[tool.operationId];
      const input = body === undefined ? pathInput(tool.path) : { ...pathInput(tool.path), body };
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
    }
  });

  test("every tool handler reaches its endpoint", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new IotHubClient({ fetch }));
    for (const tool of tools) {
      const body = BODY_INPUTS[tool.operationId];
      const input = body === undefined ? pathInput(tool.path) : { ...pathInput(tool.path), body };
      const before = calls.length;
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(calls.length).toBe(before + 1);
      const call = calls[calls.length - 1];
      expect(call?.method).toBe(tool.method);
      expect(new URL(call?.url ?? "").pathname).toBe(expectedPath(tool.path));
    }
  });

  test("every tool handler reports HTTP failures with the status prefix", async () => {
    const failing: FetchLike = async () =>
      new Response(JSON.stringify({ Code: "Unauthorized", Message: "denied" }), { status: 401 });
    const tools = createMcpTools(new IotHubClient({ fetch: failing, maxRetries: 0 }));
    for (const tool of tools) {
      const body = BODY_INPUTS[tool.operationId];
      const input = body === undefined ? pathInput(tool.path) : { ...pathInput(tool.path), body };
      const result = await tool.handler(input);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    }
  });
});
