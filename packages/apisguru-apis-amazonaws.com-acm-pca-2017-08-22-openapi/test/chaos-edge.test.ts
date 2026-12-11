/**
 * Chaos suite part two: AbortController timeouts, external aborts,
 * malformed/empty payloads, and edge-case responses that used to crash the
 * transport.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { AcmPcaApiError, AcmPcaClient, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";
import {
  createFetchStub,
  jsonResponse,
  stall,
  startMock,
  stopAllMocks,
  textResponse,
} from "./helpers";

const CA_ARN =
  "arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012";

afterEach(() => {
  stopAllMocks();
});

describe("chaos: timeouts and aborts", () => {
  test("a stalled server trips the AbortController timeout", async () => {
    const mock = startMock([() => stall()]);
    const client = new AcmPcaClient({ baseUrl: mock.baseUrl, timeoutMs: 25, maxRetries: 0 });

    const started = Date.now();
    await expect(client.getCertificateAuthorityCsr({ CertificateAuthorityArn: CA_ARN })).rejects
      .toThrow(/timed out/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("a timeout is retried and can still succeed", async () => {
    const mock = startMock([
      () => stall(),
      () => jsonResponse({ Csr: "-----BEGIN CERTIFICATE REQUEST-----" }),
    ]);
    const client = new AcmPcaClient({
      baseUrl: mock.baseUrl,
      timeoutMs: 30,
      maxRetries: 1,
      retryBaseDelayMs: 1,
    });

    const res = await client.getCertificateAuthorityCsr({ CertificateAuthorityArn: CA_ARN });
    expect(res.Csr).toContain("BEGIN CERTIFICATE REQUEST");
    expect(mock.requests).toHaveLength(2);
  });

  test("an external abort cancels the request without retrying", async () => {
    const mock = startMock([() => stall()]);
    const controller = new AbortController();
    const client = new AcmPcaClient({
      baseUrl: mock.baseUrl,
      timeoutMs: 2000,
      maxRetries: 3,
      retryBaseDelayMs: 1,
      signal: controller.signal,
    });

    setTimeout(() => controller.abort(), 20);
    await expect(client.getPolicy({ ResourceArn: CA_ARN })).rejects.toThrow();
    expect(mock.requests).toHaveLength(1);
  });

  test("an already-aborted signal fails before the first request", async () => {
    const mock = startMock([() => jsonResponse({})]);
    const controller = new AbortController();
    controller.abort();
    const client = new AcmPcaClient({ baseUrl: mock.baseUrl, signal: controller.signal });

    await expect(client.getPolicy({ ResourceArn: CA_ARN })).rejects.toThrow(/aborted/);
    expect(mock.requests).toHaveLength(0);
  });

  test("a per-call signal overrides the client signal", async () => {
    const mock = startMock([() => jsonResponse({ Policy: "ok" })]);
    const controller = new AbortController();
    controller.abort();
    const client = new AcmPcaClient({ baseUrl: mock.baseUrl, signal: controller.signal });

    const res = await client.getPolicy(
      { ResourceArn: CA_ARN },
      { signal: new AbortController().signal }
    );
    expect(res.Policy).toBe("ok");
  });

  test("a transport error surfaces after the retry budget", async () => {
    const stub = createFetchStub(() => {
      throw new TypeError("socket closed");
    });
    const client = new AcmPcaClient({
      fetch: stub.fetch,
      maxRetries: 1,
      retryBaseDelayMs: 1,
    });

    await expect(client.getPolicy({ ResourceArn: CA_ARN })).rejects.toThrow(/socket closed/);
    expect(stub.requests).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is returned as bounded text, not a crash", async () => {
    const mock = startMock([() => textResponse('{"Certificate": "truncated')]);
    const res = (await new AcmPcaClient({ baseUrl: mock.baseUrl }).getCertificate({
      CertificateAuthorityArn: CA_ARN,
      CertificateArn: CA_ARN,
    })) as unknown as string;

    expect(typeof res).toBe("string");
    expect(String(res)).toContain("truncated");
  });

  test("malformed JSON on an error status is preserved in the error body", async () => {
    const mock = startMock([() => textResponse("<html>oops</html>", 400)]);
    let caught: unknown;
    try {
      await new AcmPcaClient({ baseUrl: mock.baseUrl, maxRetries: 0 }).getPolicy({
        ResourceArn: CA_ARN,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AcmPcaApiError);
    expect(String((caught as AcmPcaApiError).body)).toContain("oops");
    expect((caught as AcmPcaApiError).toString()).toContain("AcmPcaApiError 400");
  });

  test("an empty 204 body resolves to undefined", async () => {
    const mock = startMock([() => new Response(null, { status: 204 })]);
    const res = await new AcmPcaClient({ baseUrl: mock.baseUrl }).deletePolicy({
      ResourceArn: CA_ARN,
    });
    expect(res).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const mock = startMock([() => textResponse("")]);
    const res = await new AcmPcaClient({ baseUrl: mock.baseUrl }).deletePermission({
      CertificateAuthorityArn: CA_ARN,
      Principal: "acm.amazonaws.com",
    });
    expect(res).toBeUndefined();
  });

  test("a truncated stream chunk still yields an error with the partial body", async () => {
    const mock = startMock([
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"__type": "InternalFailure", "mes'));
              controller.close();
            },
          }),
          { status: 500 }
        ),
    ]);
    let caught: unknown;
    try {
      await new AcmPcaClient({ baseUrl: mock.baseUrl, maxRetries: 0 }).issueCertificate({
        CertificateAuthorityArn: CA_ARN,
        Csr: "csr",
        SigningAlgorithm: "SHA256WITHRSA",
        Validity: { Value: 1, Type: "DAYS" },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AcmPcaApiError);
    expect(String((caught as AcmPcaApiError).body)).toContain("InternalFailure");
  });

  test("a JSON null body is returned as-is", async () => {
    const mock = startMock([() => jsonResponse(null)]);
    const res = await new AcmPcaClient({
      baseUrl: mock.baseUrl,
    }).getCertificateAuthorityCertificate({ CertificateAuthorityArn: CA_ARN });
    expect(res).toBeNull();
  });

  test("a hostile error body is redacted before reaching the caller", async () => {
    const mock = startMock([
      () =>
        jsonResponse(
          {
            __type: "AccessDeniedException",
            message: "Bearer abcdef0123456789 and AKIAABCDEFGHIJKLMNOP rejected",
          },
          403
        ),
    ]);
    let caught: unknown;
    try {
      await new AcmPcaClient({ baseUrl: mock.baseUrl, maxRetries: 0 }).getPolicy({
        ResourceArn: CA_ARN,
      });
    } catch (error) {
      caught = error;
    }

    const rendered = (caught as AcmPcaApiError).toString();
    expect(rendered).not.toContain("abcdef0123456789");
    expect(rendered).not.toContain("AKIAABCDEFGHIJKLMNOP");
    expect(rendered).toContain("[REDACTED]");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("callTool propagates a chaos 502 as an API error after retries", async () => {
    const mock = startMock([() => textResponse("bad gateway", 502)]);
    const client = new AcmPcaClient({
      baseUrl: mock.baseUrl,
      maxRetries: 1,
      retryBaseDelayMs: 1,
    });

    let caught: unknown;
    try {
      await callTool("ListTags", { CertificateAuthorityArn: CA_ARN }, client);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AcmPcaApiError);
    expect((caught as AcmPcaApiError).status).toBe(502);
    expect(mock.requests).toHaveLength(2);
  });

  test("callTool retries a 503 and returns the recovered payload", async () => {
    const mock = startMock([
      () => textResponse("unavailable", 503),
      () => jsonResponse({ CertificateAuthorities: [{ Arn: CA_ARN }] }),
    ]);
    const client = new AcmPcaClient({
      baseUrl: mock.baseUrl,
      maxRetries: 2,
      retryBaseDelayMs: 1,
    });

    const res = (await callTool(
      "ListCertificateAuthorities",
      { MaxResults: 3 },
      client
    )) as JsonObject;
    const cas = res.CertificateAuthorities as Array<{ Arn?: string }>;
    expect(cas[0]?.Arn).toBe(CA_ARN);
    expect(mock.requests).toHaveLength(2);
    expect(mock.requests[1]?.url).toContain("MaxResults=3");
  });
});
