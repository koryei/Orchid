/**
 * Minimal, dependency-free XML support for the AWS query protocol used by
 * Import/Export: requests carry a single XML document, responses come back as
 * XML that maps one element per field.
 */

/** One parsed XML value: element text, nested element, or a repeated group. */
export type XmlValue = string | XmlObject | XmlValue[];

/** Parsed XML element with child elements keyed by tag name. */
export interface XmlObject {
  [key: string]: XmlValue;
}

/** Scalar value accepted when serializing a request field. */
export type XmlScalar =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Request fields keyed by element name, in document order. */
export type XmlFields = Record<string, XmlScalar>;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith("#")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return ENTITIES[entity] ?? match;
  });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function assign(target: XmlObject, key: string, value: XmlValue): void {
  const existing = target[key];
  if (existing === undefined) {
    target[key] = value;
    return;
  }
  if (Array.isArray(existing)) {
    existing.push(value);
    return;
  }
  target[key] = [existing, value];
}

/** Parses an XML document into a {@link XmlObject}, ignoring declarations. */
export function parseXml(xml: string): XmlObject {
  const root: XmlObject = {};
  const stack: Array<{ parent: XmlObject; key: string; children: XmlObject }> = [];
  const tokenRe = /<([^>]*)>|([^<]+)/g;
  let text = "";
  let match = tokenRe.exec(xml);
  while (match !== null) {
    const tag = match[1];
    const chunk = match[2];
    if (chunk !== undefined) {
      text += chunk;
      match = tokenRe.exec(xml);
      continue;
    }
    const raw = (tag ?? "").trim();
    if (raw.length === 0 || raw.startsWith("?") || raw.startsWith("!")) {
      match = tokenRe.exec(xml);
      continue;
    }
    if (raw.startsWith("/")) {
      const entry = stack.pop();
      if (entry === undefined) {
        match = tokenRe.exec(xml);
        continue;
      }
      const hasChildren = Object.keys(entry.children).length > 0;
      assign(entry.parent, entry.key, hasChildren ? entry.children : decodeEntities(text.trim()));
      text = "";
      match = tokenRe.exec(xml);
      continue;
    }
    const selfClosing = raw.endsWith("/");
    const name = (selfClosing ? raw.slice(0, -1) : raw).trim().split(/\s/)[0] ?? "";
    const top = stack[stack.length - 1];
    const parent = top === undefined ? root : top.children;
    if (selfClosing) {
      assign(parent, name, "");
    } else {
      stack.push({ parent, key: name, children: {} });
    }
    text = "";
    match = tokenRe.exec(xml);
  }
  return root;
}

/**
 * Unwraps the single result element of a response document, e.g.
 * `<GetStatusResult><JobId>j1</JobId></GetStatusResult>` becomes
 * `{ JobId: "j1" }`. Documents without exactly one wrapper are returned as-is.
 */
export function unwrapRoot(doc: XmlObject): XmlObject {
  const entries = Object.entries(doc);
  if (entries.length !== 1) {
    return doc;
  }
  const only = entries[0];
  if (only === undefined) {
    return doc;
  }
  const value = only[1];
  if (value === undefined || typeof value !== "object" || Array.isArray(value)) {
    return doc;
  }
  return value;
}

/**
 * Serializes request fields into the operation envelope expected by the AWS
 * query protocol, e.g. `<CancelJobRequest>...fields...</CancelJobRequest>`.
 */
export function buildXmlRequest(operation: string, fields: XmlFields): string {
  const parts: string[] = [];
  for (const [name, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        parts.push(`<${name}>${escapeXml(String(item))}</${name}>`);
      }
      continue;
    }
    parts.push(`<${name}>${escapeXml(String(value))}</${name}>`);
  }
  return `<${operation}Request>${parts.join("")}</${operation}Request>`;
}

/** Reads an element that must hold text. */
export function asString(value: XmlValue | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Reads an element that must hold text, coercing it to a boolean. */
export function asBoolean(value: XmlValue | undefined): boolean | undefined {
  const text = asString(value);
  if (text === "true") {
    return true;
  }
  if (text === "false") {
    return false;
  }
  return undefined;
}

/** Reads an element that must hold text, coercing it to a finite number. */
export function asNumber(value: XmlValue | undefined): number | undefined {
  const text = asString(value);
  if (text === undefined || text.length === 0) {
    return undefined;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Reads a nested element. */
export function asObject(value: XmlValue | undefined): XmlObject | undefined {
  return value !== undefined && typeof value === "object" && !Array.isArray(value)
    ? value
    : undefined;
}

/** Reads a repeated element as a list, treating a single occurrence as one item. */
export function asArray(value: XmlValue | undefined): XmlValue[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}
