/**
 * Minimal, allocation-conscious XML reader and writer used to speak Amazon
 * SimpleDB's XML protocol. The reader handles elements, attributes,
 * self-closing tags, comments, processing instructions, DOCTYPE declarations,
 * CDATA sections and the five predefined entities; it is intentionally not a
 * validating parser.
 */
import { escapeXml, unescapeXml } from "./url";

/** One parsed XML element. */
export interface XmlNode {
  readonly name: string;
  readonly attributes: Record<string, string>;
  readonly children: XmlNode[];
  text: string;
}

/** A value that can be rendered into an XML document. */
export type XmlValue = string | number | boolean | XmlValue[] | XmlFields;

/** An object of named child elements. */
export interface XmlFields {
  readonly [key: string]: XmlValue | undefined;
}

const TAG_RE =
  /<(\/?)([A-Za-z_][\w.\-:]*)((?:\s+[A-Za-z_][\w.\-:]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
const ATTR_RE = /([A-Za-z_][\w.\-:]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function parseAttributes(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  let match: RegExpExecArray | null = ATTR_RE.exec(raw);
  while (match !== null) {
    const key = match[1] ?? "";
    const value = match[2] ?? match[3] ?? "";
    out[key] = unescapeXml(value);
    match = ATTR_RE.exec(raw);
  }
  ATTR_RE.lastIndex = 0;
  return out;
}

/**
 * Parses an XML document and returns its root element, or `null` when the
 * input contains no element.
 */
export function parseXml(input: string): XmlNode | null {
  const prepared = input
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_match: string, body: string) => escapeXml(body))
    .replace(/<!DOCTYPE[^>]*>/gi, "");

  const documentRoot: XmlNode = { name: "#document", attributes: {}, children: [], text: "" };
  const stack: XmlNode[] = [documentRoot];
  let cursor = 0;
  let match: RegExpExecArray | null = TAG_RE.exec(prepared);

  const absorbText = (raw: string): void => {
    if (raw.trim().length === 0) {
      return;
    }
    const current = stack[stack.length - 1];
    if (current !== undefined) {
      current.text += unescapeXml(raw);
    }
  };

  while (match !== null) {
    absorbText(prepared.slice(cursor, match.index));
    cursor = TAG_RE.lastIndex;
    const closing = match[1] === "/";
    const name = match[2] ?? "";
    const attributeText = match[3] ?? "";
    const selfClosing = match[4] === "/";
    const parent = stack[stack.length - 1];
    if (parent === undefined) {
      break;
    }
    if (closing) {
      if (stack.length > 1) {
        stack.pop();
      }
    } else {
      const node: XmlNode = {
        name,
        attributes: parseAttributes(attributeText),
        children: [],
        text: "",
      };
      parent.children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
    }
    match = TAG_RE.exec(prepared);
  }
  absorbText(prepared.slice(cursor));
  TAG_RE.lastIndex = 0;

  return documentRoot.children[0] ?? null;
}

/** Returns every descendant element named `name`, in document order. */
export function findAll(node: XmlNode | null, name: string): XmlNode[] {
  const out: XmlNode[] = [];
  if (node === null) {
    return out;
  }
  const walk = (current: XmlNode): void => {
    for (const child of current.children) {
      if (child.name === name) {
        out.push(child);
      }
      walk(child);
    }
  };
  walk(node);
  return out;
}

/** Returns the first descendant element named `name`, if any. */
export function findFirst(node: XmlNode | null, name: string): XmlNode | null {
  return findAll(node, name)[0] ?? null;
}

/** Returns the text of the first descendant element named `name`. */
export function textOf(node: XmlNode | null, name: string): string {
  const found = findFirst(node, name);
  return found === null ? "" : found.text;
}

function isFields(value: XmlValue): value is XmlFields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Renders one element. Arrays repeat the same element name, which is how the
 * SimpleDB protocol encodes its `Item` and `Attribute` lists.
 */
export function renderElement(name: string, value: XmlValue | undefined): string {
  if (value === undefined) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map((entry) => renderElement(name, entry)).join("");
  }
  if (isFields(value)) {
    const inner = Object.entries(value)
      .map(([key, child]) => renderElement(key, child))
      .join("");
    return inner.length === 0 ? `<${name}/>` : `<${name}>${inner}</${name}>`;
  }
  return `<${name}>${escapeXml(String(value))}</${name}>`;
}

/** Renders a complete SimpleDB request document. */
export function renderDocument(rootName: string, fields: XmlFields): string {
  const inner = Object.entries(fields)
    .map(([key, value]) => renderElement(key, value))
    .join("");
  return `<${rootName}>${inner}</${rootName}>`;
}
