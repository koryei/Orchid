/**
 * AWS Signature Version 4 request signing shared by every generated AWS SDK.
 *
 * Only Web Standards are used: `crypto.subtle` for SHA-256 and HMAC, and
 * `TextEncoder` for UTF-8 encoding. Only the headers that are always present
 * (`host`, `x-amz-date`, `x-amz-content-sha256`, `x-amz-target` and the
 * optional session token) are signed, so callers may add further headers
 * without invalidating the signature.
 */

/** Static AWS credentials used for SigV4 request signing. */
export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

/** Inputs of {@link signAwsRequest}. */
export interface SignRequestOptions {
  method: string;
  url: string;
  region: string;
  service: string;
  target?: string;
  body?: string;
  credentials: AwsCredentials;
  now?: Date;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(digest);
}

async function hmac(key: ArrayBuffer | Uint8Array, value: string): Promise<ArrayBuffer> {
  const raw =
    key instanceof Uint8Array
      ? (key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) as ArrayBuffer)
      : key;
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return globalThis.crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}

/** Compact ISO-8601 basic-format timestamps used by SigV4. */
function amzDate(now: Date): { amzDate: string; dateStamp: string } {
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: stamp, dateStamp: stamp.slice(0, 8) };
}

/**
 * Signs a request with AWS Signature Version 4 and returns every header the
 * signature covers plus the `Authorization` header.
 */
export async function signAwsRequest(
  options: SignRequestOptions
): Promise<Record<string, string>> {
  const { amzDate: date, dateStamp } = amzDate(options.now ?? new Date());
  const url = new URL(options.url);
  const payload = options.body ?? "";
  const payloadHash = await sha256Hex(payload);
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-date": date,
    "x-amz-content-sha256": payloadHash,
  };
  if (options.target !== undefined) {
    headers["x-amz-target"] = options.target;
  }
  if (options.credentials.sessionToken !== undefined) {
    headers["x-amz-security-token"] = options.credentials.sessionToken;
  }
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames
    .map((name) => `${name}:${(headers[name] ?? "").trim()}\n`)
    .join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    options.method.toUpperCase(),
    url.pathname,
    url.search.replace(/^\?/, ""),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const credentialScope = `${dateStamp}/${options.region}/${options.service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    date,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");
  const kDate = await hmac(
    new TextEncoder().encode(`AWS4${options.credentials.secretAccessKey}`),
    dateStamp
  );
  const kRegion = await hmac(kDate, options.region);
  const kService = await hmac(kRegion, options.service);
  const kSigning = await hmac(kService, "aws4_request");
  const signature = toHex(await hmac(kSigning, stringToSign));
  const credential = `${options.credentials.accessKeyId}/${credentialScope}`;
  return {
    ...headers,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": date,
    "X-Amz-SignedHeaders": signedHeaders,
    "X-Amz-Signature": signature,
    Authorization: `AWS4-HMAC-SHA256 Credential=${credential}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}
