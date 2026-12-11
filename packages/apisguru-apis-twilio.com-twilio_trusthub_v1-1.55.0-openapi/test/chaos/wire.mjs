#!/usr/bin/env node
/**
 * Rewrites src/client.ts so every generated SDK method accepts an optional
 * trailing RequestOptions (per-call AbortSignal and headers), and wires the
 * single-flight OAuth token provider into the request pipeline.
 *
 * Run once from the package root: node test/chaos/wire.mjs
 */
import fs from "node:fs";

const file = process.argv[2] ?? "src/client.ts";
let src = fs.readFileSync(file, "utf8");

if (!src.includes("TokenProvider")) {
  src = src.replace(
    "/** JSON document values used for free-form resource attributes. */",
    `import type { TokenProvider } from "./oauth.js";

/** JSON document values used for free-form resource attributes. */`
  );
  src = src.replace(
    "  readonly bearerToken?: string;",
    `  readonly bearerToken?: string;
  /** Supplies bearer tokens, refreshed single-flight across concurrent requests. */
  readonly tokenProvider?: TokenProvider;`
  );
  src = src.replace(
    "  private readonly defaultHeaders: { readonly [key: string]: string };",
    `  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly tokenProvider: TokenProvider | undefined;`
  );
  src = src.replace(
    "    this.defaultHeaders = headers;",
    `    this.defaultHeaders = headers;
    this.tokenProvider = config.tokenProvider;`
  );
  src = src.replace(
    "      const headers = new Headers(this.defaultHeaders);",
    `      const headers = new Headers(this.defaultHeaders);
      if (this.tokenProvider) headers.set("Authorization", \`Bearer \${await this.tokenProvider.getToken()}\`);`
  );
}

const methodRe = /^ {2}([a-zA-Z][a-zA-Z0-9]*)\(([^)]*)\): (Promise<[^\n]*>) \{$/gm;
let count = 0;
src = src.replace(methodRe, (line, name, params, ret) => {
  if (name === "constructor") return line;
  count += 1;
  const trimmed = params.trim();
  const hasOptions = /RequestOptions(?: = \{\})?$/.test(trimmed);
  const nextParams = hasOptions
    ? trimmed
    : trimmed.length === 0
      ? "options: RequestOptions = {}"
      : `${trimmed}, options: RequestOptions = {}`;
  return `  ${name}(${nextParams}): ${ret} {`;
});

fs.writeFileSync(file, src);
console.log(`wired ${count} methods in ${file}`);
