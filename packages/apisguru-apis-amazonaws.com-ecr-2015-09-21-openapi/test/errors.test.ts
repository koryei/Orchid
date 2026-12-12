import { describe, expect, test } from "bun:test";
import { EcrApiError, EcrClient } from "../src/client";

const BASE = "https://api.ecr.us-east-1.amazonaws.com";

interface Recorded {
  url: string;
  body: string | undefined;
}

function failing(
  status: number,
  payload: unknown
): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const text = typeof payload === "string" ? payload : JSON.stringify(payload);
    return new Response(text, {
      status,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

async function catchError(call: () => Promise<unknown>): Promise<EcrApiError> {
  try {
    await call();
  } catch (error) {
    if (error instanceof EcrApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected the call to throw");
}

describe("error decoding", () => {
  test("splits a namespaced __type into the bare error code", async () => {
    const { fetch, calls } = failing(400, {
      __type: "com.amazonaws.ecr#RepositoryNotFoundException",
      message: "missing",
    });
    const client = new EcrClient({ fetch });
    const error = await catchError(() => client.describeRepositories({}));
    expect(error.status).toBe(400);
    expect(error.code).toBe("RepositoryNotFoundException");
    expect((error.body as { message?: string }).message).toBe("missing");
    expect(error.message).toBe("HTTP 400 for DescribeRepositories");
    expect(calls).toHaveLength(1);
  });

  test("keeps a bare __type unchanged and tolerates a missing code", async () => {
    const bare = new EcrClient({ fetch: failing(400, { __type: "ThrottlingException" }).fetch });
    const none = new EcrClient({ fetch: failing(403, { message: "no type" }).fetch });
    const bareError = await catchError(() => bare.putRegistryPolicy({ policyText: "{}" }));
    const noneError = await catchError(() => none.putRegistryPolicy({ policyText: "{}" }));
    expect(bareError.code).toBe("ThrottlingException");
    expect(noneError.code).toBeUndefined();
    expect(noneError.status).toBe(403);
  });

  test("non-JSON error bodies are kept as text", async () => {
    const { fetch } = failing(400, "boom");
    const client = new EcrClient({ fetch, maxRetries: 0 });
    const error = await catchError(() => client.describeRegistry());
    expect(error.body).toBe("boom");
  });

  test("a 500 is retried and then surfaced as an API error", async () => {
    const { fetch, calls } = failing(500, { __type: "ServerException" });
    const client = new EcrClient({ fetch, maxRetries: 1 });
    const error = await catchError(() => client.describeRegistry());
    expect(error.status).toBe(500);
    expect(calls).toHaveLength(2);
  });

  test("the request targets the configured base URL", async () => {
    const { fetch, calls } = failing(404, {});
    const client = new EcrClient({ fetch, maxRetries: 0 });
    await catchError(() => client.describeRegistry());
    expect(calls[0]?.url).toBe(
      `${BASE}/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeRegistry`
    );
    expect(calls[0]?.body).toBe("{}");
  });
});

describe("response decoding", () => {
  test("an empty response body decodes to an empty object", async () => {
    const fetch = (async (): Promise<Response> =>
      new Response("", { status: 200 })) as unknown as typeof globalThis.fetch;
    const res = await new EcrClient({ fetch }).putRegistryPolicy({ policyText: "{}" });
    expect(res).toEqual({});
  });

  test("a non-JSON success body is returned as text", async () => {
    const fetch = (async (): Promise<Response> =>
      new Response("plain", { status: 200 })) as unknown as typeof globalThis.fetch;
    const res = (await new EcrClient({ fetch }).describeRegistry()) as unknown;
    expect(res).toBe("plain");
  });
});
