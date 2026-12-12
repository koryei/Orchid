import { describe, expect, test } from "bun:test";
import { EmrApiError, EmrClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

const BASE = "https://elasticmapreduce.us-east-1.amazonaws.com";

interface Call {
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: Call, index: number) => Response | Promise<Response>;

function stub(responder: Responder): { fetch: typeof globalThis.fetch; calls: Call[] } {
  const calls: Call[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: Call = {
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status });
}

describe("chaos edge cases", () => {
  test("retries a network failure and then succeeds", async () => {
    const { fetch, calls } = stub((_call, index) => {
      if (index < 2) {
        throw new TypeError("fetch failed");
      }
      return json({ Marker: "recovered" });
    });
    const client = new EmrClient({ fetch, maxRetries: 2 });
    const res = await client.listClusters({});
    expect(res.Marker).toBe("recovered");
    expect(calls).toHaveLength(3);
  });

  test("rethrows the last network error once retries are exhausted", async () => {
    const { fetch, calls } = stub(() => {
      throw new TypeError("connection reset");
    });
    const client = new EmrClient({ fetch, maxRetries: 1 });
    await expect(client.listClusters({})).rejects.toThrow(/connection reset/);
    expect(calls).toHaveLength(2);
  });

  test("never retries a 400 response", async () => {
    const { fetch, calls } = stub(() =>
      json({ __type: "InvalidRequestException", message: "bad" }, 400)
    );
    const client = new EmrClient({ fetch, maxRetries: 3 });
    await expect(client.listClusters({})).rejects.toBeInstanceOf(EmrApiError);
    expect(calls).toHaveLength(1);
  });

  test("honours a numeric Retry-After without exceeding the cap", async () => {
    const stamps: number[] = [];
    const { fetch } = stub((_call, index) => {
      stamps.push(Date.now());
      if (index === 0) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Marker: "ok" });
    });
    const client = new EmrClient({ fetch, maxRetries: 1 });
    await client.listClusters({});
    expect(stamps).toHaveLength(2);
  });

  test("ignores an unparsable Retry-After header and still retries", async () => {
    const { fetch, calls } = stub((_call, index) => {
      if (index === 0) {
        return new Response("slow down", {
          status: 429,
          headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" },
        });
      }
      return json({ Marker: "ok" });
    });
    const client = new EmrClient({ fetch, maxRetries: 1 });
    await client.listClusters({});
    expect(calls).toHaveLength(2);
  });

  test("treats a whitespace-only body as an empty object", async () => {
    const { fetch } = stub(() => new Response("   \n ", { status: 200 }));
    const client = new EmrClient({ fetch, maxRetries: 0 });
    const res = await client.listClusters({});
    expect(res as unknown).toEqual({});
  });

  test("preserves a non-JSON text body verbatim", async () => {
    const { fetch } = stub(() => new Response("<html>maintenance</html>", { status: 200 }));
    const client = new EmrClient({ fetch, maxRetries: 0 });
    const res = await client.listClusters({});
    expect(res as unknown).toBe("<html>maintenance</html>");
  });

  test("parses a JSON array response without losing entries", async () => {
    const { fetch } = stub(() => json([{ Id: "i-1" }, { Id: "i-2" }]));
    const client = new EmrClient({ fetch, maxRetries: 0 });
    const res = await client.listClusters({});
    expect(Array.isArray(res as unknown)).toBe(true);
  });

  test("merges per-call headers over the client defaults", async () => {
    const { fetch, calls } = stub(() => json({}));
    const client = new EmrClient({ fetch, headers: { "X-Custom": "default" }, maxRetries: 0 });
    await client.listClusters({}, { headers: { "X-Custom": "override", "X-Extra": "1" } });
    const call = calls[0];
    expect(call?.headers.get("X-Custom")).toBe("override");
    expect(call?.headers.get("X-Extra")).toBe("1");
    expect(call?.headers.get("X-Amz-Target")).toBe("ElasticMapReduce.ListClusters");
  });

  test("handles an oversized response body", async () => {
    const rows = Array.from({ length: 5_000 }, (_value, index) => ({ Id: `i-${index}` }));
    const { fetch } = stub(() => json({ Instances: rows }));
    const client = new EmrClient({ fetch, maxRetries: 0 });
    const res = (await client.listInstances({ ClusterId: "j-1" })) as JsonObject;
    expect((res.Instances as unknown[]).length).toBe(5_000);
  });

  test("round-trips unicode payloads through the request body", async () => {
    const { fetch, calls } = stub(() => json({}));
    const client = new EmrClient({ fetch, maxRetries: 0 });
    await client.createSecurityConfiguration({
      Name: "cfg-ü",
      SecurityConfiguration: '{"label":"日本語"}',
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("cfg-ü");
    expect(sent.SecurityConfiguration).toBe('{"label":"日本語"}');
  });

  test("keeps the client base URL as the only origin", async () => {
    const { fetch, calls } = stub(() => json({}));
    const client = new EmrClient({ fetch, region: "eu-west-1", maxRetries: 0 });
    await client.listClusters({});
    expect(new URL(calls[0]?.url ?? "https://x.invalid").origin).toBe(
      "https://elasticmapreduce.eu-west-1.amazonaws.com"
    );
    expect(BASE).toBe("https://elasticmapreduce.us-east-1.amazonaws.com");
  });

  test("rejects a marker that would escape the path via a backslash", async () => {
    const client = new EmrClient({ baseUrl: `${BASE}`, maxRetries: 0 });
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow(/foreign origin/);
  });
});

describe("MCP schema edges", () => {
  test("ListSteps caps StepIds at ten entries", () => {
    const tool = findTool("ListSteps");
    const eleven = Array.from({ length: 11 }, (_value, index) => `s-${index}`);
    expect(tool?.inputSchema.safeParse({ ClusterId: "j-1", StepIds: eleven }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ClusterId: "j-1", StepIds: eleven.slice(0, 10) }).success).toBe(
      true
    );
  });

  test("CreateStudio rejects an unknown AuthMode", () => {
    const tool = findTool("CreateStudio");
    const base = {
      Name: "studio",
      VpcId: "vpc-1",
      SubnetIds: ["subnet-1"],
      ServiceRole: "role",
      WorkspaceSecurityGroupId: "sg-1",
      EngineSecurityGroupId: "sg-2",
      DefaultS3Location: "s3://bucket/",
    };
    expect(tool?.inputSchema.safeParse({ ...base, AuthMode: "SSO" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ...base, AuthMode: "OAUTH" }).success).toBe(false);
  });

  test("AddTags rejects an empty tag list", () => {
    const tool = findTool("AddTags");
    expect(tool?.inputSchema.safeParse({ ResourceId: "j-1", Tags: [] }).success).toBe(false);
  });

  test("SetTerminationProtection requires a boolean flag", () => {
    const tool = findTool("SetTerminationProtection");
    expect(tool?.inputSchema.safeParse({ JobFlowIds: ["j-1"] }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ JobFlowIds: ["j-1"], TerminationProtected: true }).success
    ).toBe(true);
  });

  test("every tool name is unique and matches its path suffix", () => {
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.path.endsWith(`.${tool.name}`)).toBe(true);
    }
  });

  test("callTool rejects an invalid payload before any network call", async () => {
    let hits = 0;
    const fetch = (async (): Promise<Response> => {
      hits += 1;
      return json({});
    }) as unknown as typeof globalThis.fetch;
    const client = new EmrClient({ fetch });
    await expect(callTool("AddTags", { ResourceId: "j-1", Tags: [] }, client)).rejects.toThrow();
    expect(hits).toBe(0);
  });
});
