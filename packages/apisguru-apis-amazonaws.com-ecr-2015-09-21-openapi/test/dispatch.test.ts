import { describe, expect, test } from "bun:test";
import {
  EcrClient,
  OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { createSecureClient } from "../src/secure";
import { callHardenedTool } from "../src/hardened";
import { bounded } from "../src/schema";
import { z } from "zod";

const BASE = "https://api.ecr.us-east-1.amazonaws.com";
const ARN = "arn:aws:ecr:us-east-1:123456789012:repository/ubuntu";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recorder(payload: unknown = {}): {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function first(calls: Recorded[]): Recorded {
  const call = calls[0];
  if (call === undefined) {
    throw new Error("no call recorded");
  }
  return call;
}

describe("generic dispatch", () => {
  test("every operation id is dispatchable through call()", async () => {
    const { fetch, calls } = recorder();
    const client = new EcrClient({ fetch });
    for (const operationId of OPERATION_IDS) {
      await client.call(operationId, {});
    }
    expect(calls).toHaveLength(OPERATION_IDS.length);
    OPERATION_IDS.forEach((operationId, index) => {
      const call = calls[index];
      expect(call?.url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`);
      expect(call?.method).toBe("POST");
      expect(call?.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.${operationId}`);
    });
  });

  test("call() omits the request body when none is given", async () => {
    const { fetch, calls } = recorder();
    await new EcrClient({ fetch }).call("DescribeRegistry");
    expect(first(calls).body).toBeUndefined();
  });

  test("call() serialises the body as JSON", async () => {
    const { fetch, calls } = recorder();
    await new EcrClient({ fetch }).call("DescribeRepositories", { maxResults: 3 });
    expect(JSON.parse(first(calls).body ?? "{}")).toEqual({ maxResults: 3 });
  });
});

describe("pagination query", () => {
  test("paging operations move maxResults and nextToken into the query", async () => {
    const { fetch, calls } = recorder();
    const client = new EcrClient({ fetch });
    await client.describeImages({ repositoryName: "ubuntu", maxResults: 5, nextToken: "tok" });
    await client.listImages({ repositoryName: "ubuntu", maxResults: 2 });
    await client.describeRepositories({ nextToken: "t2" });
    expect(calls[0]?.url).toBe(
      `${BASE}/?maxResults=5&nextToken=tok#X-Amz-Target=${SERVICE_TARGET_PREFIX}.DescribeImages`
    );
    expect(calls[1]?.url).toBe(
      `${BASE}/?maxResults=2#X-Amz-Target=${SERVICE_TARGET_PREFIX}.ListImages`
    );
    expect(calls[2]?.url).toBe(
      `${BASE}/?nextToken=t2#X-Amz-Target=${SERVICE_TARGET_PREFIX}.DescribeRepositories`
    );
  });

  test("non-paging operations keep pagination fields in the body only", async () => {
    const { fetch, calls } = recorder();
    await new EcrClient({ fetch }).listTagsForResource({ resourceArn: ARN, nextToken: "tok" });
    expect(first(calls).url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.ListTagsForResource`);
    expect(JSON.parse(first(calls).body ?? "{}")).toEqual({ resourceArn: ARN, nextToken: "tok" });
  });

  test("non-scalar pagination fields are not serialised into the query", async () => {
    const { fetch, calls } = recorder();
    await new EcrClient({ fetch }).describeImages({
      repositoryName: "ubuntu",
      maxResults: "many" as unknown as number,
      nextToken: 7 as unknown as string,
    });
    expect(first(calls).url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.DescribeImages`);
  });

  test("a hostile pagination token is refused before the request", async () => {
    const { fetch, calls } = recorder();
    await expect(
      new EcrClient({ fetch }).describeImages({ repositoryName: "ubuntu", nextToken: "a\u0000b" })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("an empty page size is dropped from the query", async () => {
    const { fetch, calls } = recorder();
    await new EcrClient({ fetch }).listImages({ repositoryName: "ubuntu", maxResults: 0 });
    expect(first(calls).url).toBe(`${BASE}/?maxResults=0#X-Amz-Target=${SERVICE_TARGET_PREFIX}.ListImages`);
  });
});

describe("hardened surface", () => {
  test("credential-shaped text is redacted from a handler error", async () => {
    const fetch = (async (): Promise<Response> => {
      throw new Error("upstream said Bearer SUPERSECRET");
    }) as unknown as typeof globalThis.fetch;
    let caught: unknown;
    try {
      await callHardenedTool("ListTagsForResource", { resourceArn: ARN }, new EcrClient({ fetch }));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).not.toContain("SUPERSECRET");
  });

  test("bounded() rejects a payload nested past the depth budget", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 60; i += 1) {
      deep = { child: deep };
    }
    expect(bounded(z.unknown()).safeParse(deep).success).toBe(false);
    expect(bounded(z.unknown()).safeParse({ ok: true }).success).toBe(true);
  });
});

describe("secure client", () => {
  test("pins the transport to the configured origin", async () => {
    const { fetch, calls } = recorder({ registryId: "123456789012" });
    const client = createSecureClient({ fetch });
    const res = await client.describeRegistry();
    expect(res.registryId).toBe("123456789012");
    expect(first(calls).url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.DescribeRegistry`);
  });

  test("an explicit allowed origin keeps the request on the base origin", async () => {
    const { fetch, calls } = recorder({ registryId: "123456789012" });
    const client = createSecureClient({ fetch, allowedOrigin: BASE });
    await client.describeRegistry();
    expect(new URL(first(calls).url).origin).toBe(BASE);
    expect(() => createClient().buildUrl("/#X-Amz-Target=A.B")).not.toThrow();
  });

  test("a header with a control character is refused at construction", () => {
    expect(() =>
      createSecureClient({ headers: { "X-Amz-Security-Token": "a\r\nX-Evil: 1" } })
    ).toThrow(/control characters/);
  });
});

describe("tool table", () => {
  test("every tool name is unique and matches an operation id", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    expect([...names].sort()).toEqual([...OPERATION_IDS].sort());
  });

  test("every tool schema rejects a non-object input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse("not-an-object").success).toBe(false);
    }
  });

  test("operations without parameters accept an empty object", () => {
    for (const name of [
      "DeleteRegistryPolicy",
      "DescribeRegistry",
      "GetRegistryPolicy",
      "GetRegistryScanningConfiguration",
    ]) {
      expect(findTool(name)?.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("nested schemas validate their inner shapes", () => {
    expect(
      findTool("PutReplicationConfiguration")?.inputSchema.safeParse({ replicationConfiguration: {} })
        .success
    ).toBe(false);
    expect(
      findTool("PutReplicationConfiguration")?.inputSchema.safeParse({
        replicationConfiguration: {
          rules: [{ destinations: [{ region: "eu-west-1", registryId: "123456789012" }] }],
        },
      }).success
    ).toBe(true);
    expect(
      findTool("PutRegistryPolicy")?.inputSchema.safeParse({ policyText: "x".repeat(10241) }).success
    ).toBe(false);
    expect(
      findTool("DeletePullThroughCacheRule")?.inputSchema.safeParse({ ecrRepositoryPrefix: "a" })
        .success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: "short", tags: [] }).success
    ).toBe(false);
  });

  test("listTools mirrors the tool table", () => {
    const listed = listTools();
    expect(listed.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
    const entry = listed[0];
    expect(entry?.description.length).toBeGreaterThan(0);
  });

  test("callTool validates before dispatching and forwards the client", async () => {
    const { fetch, calls } = recorder({ tags: [] });
    const res = await callTool("ListTagsForResource", { resourceArn: ARN }, new EcrClient({ fetch }));
    expect((res as JsonObject).tags).toEqual([]);
    expect(calls).toHaveLength(1);
  });
});
