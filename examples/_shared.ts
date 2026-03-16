import { resolve } from "node:path";
import { inspect } from "node:util";
import { fileURLToPath } from "node:url";

export type ExampleSourceCase = {
  label: string;
  values: unknown;
};

export type ExampleResultCase = {
  label: string;
  value: unknown;
};

export type ExampleCase = {
  id: string;
  title: string;
  summary: string;
  source: {
    template: unknown;
    values?: unknown;
    options?: unknown;
    cases?: ExampleSourceCase[];
  };
  run: () => unknown;
};

export function isMainModule(importMetaUrl: string) {
  const entry = process.argv[1];

  if (!entry) {
    return false;
  }

  return resolve(entry) === fileURLToPath(importMetaUrl);
}

export function renderExample(example: ExampleCase) {
  const lines = [
    "============================================================",
    example.title,
    `id: ${example.id}`,
    `说明: ${example.summary}`,
    "",
    "输入源",
    "template:",
    formatValue(example.source.template),
  ];

  if ("values" in example.source && example.source.values !== undefined) {
    lines.push("", "values:", formatValue(example.source.values));
  }

  if ("options" in example.source && example.source.options !== undefined) {
    lines.push("", "options:", formatValue(example.source.options));
  }

  if (example.source.cases?.length) {
    lines.push("", "cases:");

    for (const [index, inputCase] of example.source.cases.entries()) {
      lines.push(`${index + 1}. ${inputCase.label}`);
      lines.push(formatValue(inputCase.values));
    }
  }

  lines.push("", "结果");

  const result = example.run();

  if (isExampleResultCases(result)) {
    for (const [index, item] of result.entries()) {
      lines.push(`${index + 1}. ${item.label}`);
      lines.push(formatValue(item.value));
    }
  } else {
    lines.push(formatValue(result));
  }

  return lines.join("\n");
}

export function renderExamples(cases: ExampleCase[]) {
  return cases.map((example) => renderExample(example)).join("\n\n");
}

export function printExample(example: ExampleCase) {
  console.log(renderExample(example));
}

export function printExamples(cases: ExampleCase[]) {
  console.log(renderExamples(cases));
}

function isExampleResultCases(value: unknown): value is ExampleResultCase[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "label" in item &&
        typeof item.label === "string" &&
        "value" in item,
    )
  );
}

function formatValue(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  return inspect(value, {
    colors: false,
    compact: false,
    depth: null,
    sorted: false,
  });
}
