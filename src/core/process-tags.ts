/**
 * @fileoverview 轻量标签模板处理
 */

import { hasOwn } from "../utils/is.js";
import type { FillIssue, FillRuntimeContext, TagTemplate, TagTemplateContext } from "../types.js";

const EMPTY_PAIR_PATTERN = /^(<([A-Za-z][A-Za-z0-9_.:-]*)([^>]*)>)(<\/\2>)$/;
const TAG_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_.:-]*$/;

type ParsedTag = {
  type: "open" | "close" | "self";
  name: string;
  start: number;
  end: number;
  attrs: Record<string, string | true>;
  rawAttrs: string;
};

type ParseResult = {
  closeEnd?: number;
  closeStart?: number;
  closed: boolean;
  hasRecoverableError: boolean;
  hasTag: boolean;
  index: number;
  nodes: ParsedTagNode[];
  ok: boolean;
};

export type ParsedTagNode =
  | {
      kind: "text";
      raw: boolean;
      value: string;
    }
  | {
      attrs: Record<string, string | true>;
      children: ParsedTagNode[];
      kind: "tag";
      name: string;
      rawAttrs: string;
      rawClose: string;
      rawOpen: string;
      selfClosing: boolean;
    };

export interface ParsedTagTemplate {
  hasTag: boolean;
  nodes: ParsedTagNode[];
}

let parseTagTemplateCallCount = 0;

function createUnsupportedTagIssue(path: string[]): FillIssue {
  return {
    code: "unsupported_nested_tags",
    message: "标签模板解析失败，已按普通文本回退异常片段",
    path: [...path],
    severity: "warning",
  };
}

function createMaxDepthIssue(path: string[], maxTagDepth: number): FillIssue {
  return {
    code: "max_depth_exceeded",
    message: `标签嵌套深度超过限制: ${maxTagDepth}`,
    path: [...path],
    severity: "error",
  };
}

function findTagEnd(text: string, index: number): number {
  let quote: `"` | `'` | null = null;

  for (let cursor = index + 1; cursor < text.length; cursor++) {
    const current = text[cursor]!;

    if (quote) {
      if (current === quote) {
        quote = null;
      }
      continue;
    }

    if (current === `"` || current === `'`) {
      quote = current;
      continue;
    }

    if (current === ">") {
      return cursor;
    }
  }

  return -1;
}

function parseAttributes(input: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  let index = 0;

  while (index < input.length) {
    while (index < input.length && /\s/.test(input[index]!)) {
      index++;
    }
    if (index >= input.length) {
      break;
    }

    const nameStart = index;
    while (index < input.length && !/[\s=]/.test(input[index]!)) {
      index++;
    }
    const name = input.slice(nameStart, index);
    if (!name) {
      break;
    }

    while (index < input.length && /\s/.test(input[index]!)) {
      index++;
    }

    if (input[index] !== "=") {
      attrs[name] = true;
      continue;
    }

    index++;
    while (index < input.length && /\s/.test(input[index]!)) {
      index++;
    }

    if (index >= input.length) {
      attrs[name] = "";
      break;
    }

    const quote = input[index]!;
    let value = "";
    if (quote === `"` || quote === `'`) {
      index++;
      const valueStart = index;
      while (index < input.length && input[index] !== quote) {
        index++;
      }
      value = input.slice(valueStart, index);
      if (index < input.length) {
        index++;
      }
    } else {
      const valueStart = index;
      while (index < input.length && !/\s/.test(input[index]!)) {
        index++;
      }
      value = input.slice(valueStart, index);
    }

    attrs[name] = value;
  }

  return attrs;
}

function replaceTemplateAttrs(template: string, attrs: Record<string, string | true>): string {
  if (!template.includes("{{attrs.")) {
    return template;
  }

  return template.replace(/\{\{attrs\.([A-Za-z0-9_.:-]+)\}\}/g, (full, key: string) => {
    if (!hasOwn(attrs, key)) {
      return "";
    }
    const value = attrs[key];
    return value === true ? "true" : String(value);
  });
}

function applyTagTemplate(
  template: TagTemplate,
  tagName: string,
  children: string,
  context: FillRuntimeContext,
  path: string[],
  attrs: Record<string, string | true>,
  rawAttrs: string,
): string | null {
  if (typeof template === "function") {
    try {
      const output = template({
        tag: tagName,
        attrs,
        rawAttrs,
        children,
        path: [...path],
        values: context.values,
        options: context.options,
      } as TagTemplateContext);
      if (typeof output === "string") {
        return output;
      }
      context.reportIssue({
        code: "invalid_tag_template",
        message: `标签模板必须返回字符串: ${tagName}`,
        path: [...path],
        severity: "warning",
      });
      return null;
    } catch (error) {
      context.reportIssue({
        code: "invalid_tag_template",
        message: `标签模板执行失败: ${tagName} (${
          error instanceof Error ? error.message : String(error)
        })`,
        path: [...path],
        severity: "warning",
      });
      return null;
    }
  }

  if (template.includes("{{children}}")) {
    const rendered = template.split("{{children}}").join(children);
    return replaceTemplateAttrs(rendered, attrs);
  }

  const matched = template.match(EMPTY_PAIR_PATTERN);
  if (!matched) {
    return null;
  }

  const rendered = `${matched[1]}${children}${matched[4]}`;
  return replaceTemplateAttrs(rendered, attrs);
}

function parseTagAt(text: string, index: number): ParsedTag | null {
  if (text[index] !== "<") {
    return null;
  }

  const end = findTagEnd(text, index);
  if (end === -1) {
    return null;
  }

  let inner = text.slice(index + 1, end).trim();
  if (inner.length === 0) {
    return null;
  }

  if (inner.startsWith("!") || inner.startsWith("?")) {
    return null;
  }

  let type: ParsedTag["type"] = "open";
  if (inner.startsWith("/")) {
    type = "close";
    inner = inner.slice(1).trim();
  }

  let isSelfClosing = false;
  const maybeSelfClosing =
    type === "open" && inner.endsWith("/") && inner[inner.length - 2] !== "=";
  if (maybeSelfClosing) {
    isSelfClosing = true;
    inner = inner.slice(0, -1).trim();
  }

  const spaceIndex = inner.search(/\s/);
  const name = spaceIndex === -1 ? inner : inner.slice(0, spaceIndex);
  if (!name || !TAG_NAME_PATTERN.test(name)) {
    return null;
  }

  if (isSelfClosing) {
    type = "self";
  }

  const rawAttrs = spaceIndex === -1 ? "" : inner.slice(spaceIndex).trim();
  const attrs = type === "close" ? {} : parseAttributes(rawAttrs);

  return {
    type,
    name,
    start: index,
    end: end + 1,
    attrs,
    rawAttrs,
  };
}

function parseSegment(
  text: string,
  path: string[],
  maxTagDepth: number,
  reportIssue: (issue: FillIssue) => void,
  startIndex: number,
  endTagName?: string,
  depth = 0,
): ParseResult {
  if (depth > maxTagDepth) {
    reportIssue(createMaxDepthIssue(path, maxTagDepth));
    return {
      closed: false,
      hasRecoverableError: false,
      hasTag: false,
      index: startIndex,
      nodes: [],
      ok: false,
    };
  }

  let index = startIndex;
  let hasRecoverableError = false;
  let hasTag = false;
  let textBuffer = "";
  const nodes: ParsedTagNode[] = [];

  const appendTextNode = (value: string, raw: boolean): void => {
    if (value.length === 0) {
      return;
    }

    const previous = nodes[nodes.length - 1];
    if (previous?.kind === "text" && previous.raw === raw) {
      previous.value += value;
    } else {
      nodes.push({ kind: "text", raw, value });
    }
  };

  const flushText = (): void => {
    if (textBuffer.length === 0) {
      return;
    }

    appendTextNode(textBuffer, false);
    textBuffer = "";
  };

  while (index < text.length) {
    const nextTagIndex = text.indexOf("<", index);
    if (nextTagIndex === -1) {
      textBuffer += text.slice(index);
      index = text.length;
      break;
    }

    if (nextTagIndex > index) {
      textBuffer += text.slice(index, nextTagIndex);
      index = nextTagIndex;
    }

    const tag = parseTagAt(text, index);
    if (!tag) {
      textBuffer += text[index];
      index += 1;
      continue;
    }

    if (tag.type === "close") {
      if (endTagName && tag.name === endTagName) {
        flushText();
        return {
          closeEnd: tag.end,
          closeStart: tag.start,
          closed: true,
          hasRecoverableError,
          hasTag,
          index: tag.end,
          nodes,
          ok: true,
        };
      }

      if (endTagName) {
        flushText();
        return {
          closed: false,
          hasRecoverableError: true,
          hasTag,
          index: tag.end,
          nodes,
          ok: true,
        };
      }

      hasRecoverableError = true;
      flushText();
      appendTextNode(text.slice(tag.start, tag.end), true);
      index = tag.end;
      continue;
    }

    if (tag.type === "self") {
      flushText();
      nodes.push({
        attrs: tag.attrs,
        children: [],
        kind: "tag",
        name: tag.name,
        rawAttrs: tag.rawAttrs,
        rawClose: "",
        rawOpen: text.slice(tag.start, tag.end),
        selfClosing: true,
      });
      hasTag = true;
      index = tag.end;
      continue;
    }

    const child = parseSegment(text, path, maxTagDepth, reportIssue, tag.end, tag.name, depth + 1);
    if (!child.ok) {
      return child;
    }

    if (!child.closed || child.closeStart === undefined || child.closeEnd === undefined) {
      hasRecoverableError = true;
      flushText();
      appendTextNode(text.slice(tag.start, child.index), true);
      index = child.index;
      continue;
    }

    flushText();
    nodes.push({
      attrs: tag.attrs,
      children: child.nodes,
      kind: "tag",
      name: tag.name,
      rawAttrs: tag.rawAttrs,
      rawClose: text.slice(child.closeStart, child.closeEnd),
      rawOpen: text.slice(tag.start, tag.end),
      selfClosing: false,
    });
    hasRecoverableError ||= child.hasRecoverableError;
    hasTag = true;
    index = child.closeEnd;
  }

  flushText();

  return {
    closed: false,
    hasRecoverableError,
    hasTag,
    index,
    nodes,
    ok: true,
  };
}

export function parseTagTemplate(
  text: string,
  maxTagDepth: number,
  path: string[],
  reportIssue: (issue: FillIssue) => void,
): { ok: boolean; template?: ParsedTagTemplate } {
  parseTagTemplateCallCount++;

  const parsed = parseSegment(text, path, maxTagDepth, reportIssue, 0);
  if (!parsed.ok) {
    return { ok: false };
  }

  if (parsed.hasRecoverableError) {
    reportIssue(createUnsupportedTagIssue(path));
  }

  return {
    ok: true,
    template: {
      hasTag: parsed.hasTag,
      nodes: parsed.nodes,
    },
  };
}

export function renderParsedTagTemplate(
  template: ParsedTagTemplate,
  context: FillRuntimeContext,
  path: string[],
  renderText: (text: string) => string,
): string {
  const renderNode = (node: ParsedTagNode): string => {
    if (node.kind === "text") {
      return node.raw ? node.value : renderText(node.value);
    }

    const children = node.children.map(renderNode).join("");
    const fallback = node.selfClosing
      ? renderText(node.rawOpen)
      : `${renderText(node.rawOpen)}${children}${renderText(node.rawClose)}`;

    const templateValue = context.options.tags[node.name];
    if (!templateValue) {
      return fallback;
    }

    const rendered = applyTagTemplate(
      templateValue,
      node.name,
      children,
      context,
      path,
      node.attrs,
      node.rawAttrs,
    );

    if (rendered === null) {
      if (typeof templateValue === "string") {
        context.reportIssue({
          code: "invalid_tag_template",
          message: `标签模板无效，必须包含 {{children}} 或空标签包裹结构: ${node.name}`,
          path: [...path],
          severity: "warning",
        });
      }

      return fallback;
    }

    return renderText(rendered);
  };

  return template.nodes.map(renderNode).join("");
}

export function getParseTagTemplateCallCountForTest(): number {
  return parseTagTemplateCallCount;
}

export function resetParseTagTemplateCallCountForTest(): void {
  parseTagTemplateCallCount = 0;
}
