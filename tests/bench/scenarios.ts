import { example as campaignBannerI18n } from "../../examples/campaign-banner-i18n.js";
import { example as cmsArticleFragment } from "../../examples/cms-article-fragment.js";
import { example as invoiceReminderEmail } from "../../examples/invoice-reminder-email.js";
import { example as orderConfirmationPayload } from "../../examples/order-confirmation-payload.js";
import { example as shipmentStatusRichText } from "../../examples/shipment-status-rich-text.js";
import { example as singleBracesNotification } from "../../examples/single-braces-notification.js";
import { example as supportTicketSummary } from "../../examples/support-ticket-summary.js";
import type { ExampleCase } from "../../examples/_shared.js";
import { DEFAULT_CACHE_SIZE } from "../../src/core/normalize-options.js";
import type { FillOptions, FillValues } from "../../src/index.js";

const ONE_SHOT_VARIANT_COUNT = DEFAULT_CACHE_SIZE + 56;
const REPEAT_VALUE_CASE_COUNT = 256;

type BenchTemplate = string | unknown[] | Record<string, unknown>;

export type OneShotVariant<TTemplate extends BenchTemplate = BenchTemplate> = {
  label: string;
  options?: FillOptions;
  template: TTemplate;
  values: FillValues;
};

export type OneShotBenchScenario<TTemplate extends BenchTemplate = BenchTemplate> = {
  id: string;
  summary: string;
  title: string;
  variants: OneShotVariant<TTemplate>[];
};

export type RepeatValueCase = {
  label: string;
  values: FillValues;
};

export type RepeatBenchScenario<TTemplate extends BenchTemplate = BenchTemplate> = {
  id: string;
  summary: string;
  template: TTemplate;
  title: string;
  options?: FillOptions;
  valueCases: RepeatValueCase[];
};

export type MicroBenchScenario<TTemplate extends BenchTemplate = BenchTemplate> = {
  id: string;
  summary: string;
  template: TTemplate;
  title: string;
  options?: FillOptions;
  values: FillValues;
};

const NAME_SUFFIXES = ["Lin", "Ada", "Qin", "Mina", "Noah", "Jules", "Rui", "Ivy"] as const;

const COPY_SUFFIXES = [
  "限时批次",
  "工作台版",
  "运营版",
  "高优先级",
  "新客分组",
  "复购分组",
] as const;

const DESCRIPTION_SUFFIXES = [
  "适用于 APAC",
  "适用于站内信",
  "适用于 App Push",
  "适用于客服面板",
] as const;

const GENERIC_SUFFIXES = ["A 组", "B 组", "晨间批次", "晚间批次", "国际站", "本地站"] as const;

export const oneShotBenchScenarios: OneShotBenchScenario[] = [
  createOneShotScenario(singleBracesNotification),
  createOneShotScenario(orderConfirmationPayload),
  createOneShotScenario(invoiceReminderEmail),
];

export const repeatBenchScenarios: RepeatBenchScenario[] = [
  createRepeatScenario(supportTicketSummary),
  createRepeatScenario(cmsArticleFragment),
  createRepeatScenario(campaignBannerI18n),
];

export const microBenchScenarios: MicroBenchScenario[] = [
  {
    id: "simple-string",
    summary: "短字符串占位符替换",
    template: "Hello {{user.name}}, order {{order.id}} is {{order.status}}",
    title: "短字符串",
    values: {
      order: {
        id: "ORD-2026-001",
        status: "paid",
      },
      user: {
        name: "Lin",
      },
    },
  },
  {
    id: "fallback-string",
    summary: "含默认值回退的字符串模板",
    options: {
      defaultValue: "待确认",
    } as FillOptions,
    template:
      "{{company.name}} 提醒：发票 {{invoice.id}} 金额 {{invoice.amount}} {{invoice.currency}}，到期日 {{invoice.dueDate}}。",
    title: "默认值回退",
    values: {
      company: {
        name: "Acme Cloud",
      },
      invoice: {
        amount: 2400,
        currency: "CNY",
        dueDate: undefined,
        id: "INV-9001",
      },
    },
  },
  {
    id: "tag-rich-text",
    summary: "含标签和属性的富文本字符串",
    options: asFillOptions(shipmentStatusRichText.source.options),
    template: asTemplate(shipmentStatusRichText.source.template),
    title: "富文本标签",
    values: asValues(shipmentStatusRichText.source.values),
  },
  {
    id: "object-payload",
    summary: "对象模板渲染，覆盖数组、布尔值和数字",
    template: asTemplate(supportTicketSummary.source.template),
    title: "对象 payload",
    values: asValues(supportTicketSummary.source.values),
  },
];

function createOneShotScenario(example: ExampleCase): OneShotBenchScenario {
  const baseTemplate = asTemplate(example.source.template);
  const baseValues = asValues(example.source.values);
  const options = asFillOptions(example.source.options);

  return {
    id: example.id,
    summary: example.summary,
    title: example.title,
    variants: Array.from({ length: ONE_SHOT_VARIANT_COUNT }, (_, index) => ({
      label: `template-${index + 1}`,
      options,
      template: markTemplateVariant(baseTemplate, index),
      values: varyValues(baseValues, index),
    })),
  };
}

function createRepeatScenario(example: ExampleCase): RepeatBenchScenario {
  const template = asTemplate(example.source.template);
  const options = asFillOptions(example.source.options);
  const sourceCases = example.source.cases?.map((inputCase) => ({
    label: inputCase.label,
    values: asValues(inputCase.values),
  })) ?? [{ label: "base", values: asValues(example.source.values) }];

  return {
    id: example.id,
    options,
    summary: example.summary,
    template,
    title: example.title,
    valueCases: Array.from({ length: REPEAT_VALUE_CASE_COUNT }, (_, index) => {
      const sourceCase = sourceCases[index % sourceCases.length]!;
      return {
        label: `${sourceCase.label}-${index + 1}`,
        values: varyValues(sourceCase.values, index),
      };
    }),
  };
}

function asTemplate(value: unknown): BenchTemplate {
  if (typeof value === "string" || Array.isArray(value) || isPlainObject(value)) {
    return value;
  }

  throw new TypeError("benchmark template 必须是字符串、数组或对象");
}

function asValues(value: unknown): FillValues {
  if (!isPlainObject(value)) {
    throw new TypeError("benchmark values 必须是对象");
  }

  return cloneDeep(value) as FillValues;
}

function asFillOptions(value: unknown): FillOptions | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!isPlainObject(value)) {
    throw new TypeError("benchmark options 必须是对象");
  }

  return cloneDeep(value) as FillOptions;
}

function markTemplateVariant(template: BenchTemplate, index: number): BenchTemplate {
  const marker = `bench-${String(index + 1).padStart(3, "0")}`;
  return cloneWithFirstStringMutation(template, (value) => injectTemplateMarker(value, marker));
}

function injectTemplateMarker(value: string, marker: string): string {
  if (value.startsWith("/")) {
    return `${value}${value.includes("?") ? "&" : "?"}bench=${marker}`;
  }

  return `[${marker}] ${value}`;
}

function varyValues(values: FillValues, seed: number): FillValues {
  return cloneAndVary(values, seed, []) as FillValues;
}

function cloneAndVary(value: unknown, seed: number, path: string[]): unknown {
  if (value === undefined || value === null) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item, index) => cloneAndVary(item, seed, [...path, String(index)]));
  }

  if (isPlainObject(value)) {
    const next: Record<string, unknown> = {};

    for (const key of Object.keys(value)) {
      next[key] = cloneAndVary((value as Record<string, unknown>)[key], seed, [...path, key]);
    }

    return next;
  }

  if (typeof value === "string") {
    return varyString(value, path, seed);
  }

  if (typeof value === "number") {
    return varyNumber(value, path, seed);
  }

  if (typeof value === "boolean") {
    return seed % 2 === 0 ? value : !value;
  }

  return value;
}

function varyString(value: string, path: string[], seed: number): string {
  const last = path[path.length - 1] ?? "";
  const token = String(seed + 1).padStart(3, "0");

  if (value.startsWith("/")) {
    return `${value}${value.includes("?") ? "&" : "?"}v=${token}`;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.valueOf())) {
      date.setUTCMinutes(date.getUTCMinutes() + seed + 1);
      return date.toISOString();
    }
  }

  if (last === "currency") {
    return value;
  }

  if (last === "name") {
    return `${pickFrom(NAME_SUFFIXES, seed)} ${token}`;
  }

  if (
    last === "id" ||
    last.endsWith("Id") ||
    last === "slug" ||
    last === "code" ||
    last === "priority"
  ) {
    return `${value}-${token}`;
  }

  if (last === "title" || last === "cta" || last === "ctaLabel" || last === "topic") {
    return `${value} ${pickFrom(COPY_SUFFIXES, seed)}`;
  }

  if (last === "lead" || last === "summary" || last === "preview") {
    return `${value} ${pickFrom(DESCRIPTION_SUFFIXES, seed)}`;
  }

  return `${value} ${pickFrom(GENERIC_SUFFIXES, seed)}`;
}

function varyNumber(value: number, path: string[], seed: number): number {
  const last = path[path.length - 1] ?? "";
  const delta = (seed % 7) + 1;

  if (last === "amount") {
    return value + delta * 10;
  }

  return value + delta;
}

function cloneWithFirstStringMutation(
  value: BenchTemplate,
  mutate: (value: string) => string,
): BenchTemplate {
  const [next] = cloneFirstStringNode(value, mutate);
  return next as BenchTemplate;
}

function cloneFirstStringNode(
  value: unknown,
  mutate: (value: string) => string,
): [unknown, boolean] {
  if (typeof value === "string") {
    return [mutate(value), true];
  }

  if (Array.isArray(value)) {
    const next: unknown[] = [];
    let done = false;

    for (const item of value) {
      if (done) {
        next.push(cloneDeep(item));
        continue;
      }

      const [child, childDone] = cloneFirstStringNode(item, mutate);
      next.push(child);
      done = childDone;
    }

    return [next, done];
  }

  if (isPlainObject(value)) {
    const next: Record<string, unknown> = {};
    let done = false;

    for (const key of Object.keys(value)) {
      if (done) {
        next[key] = cloneDeep((value as Record<string, unknown>)[key]);
        continue;
      }

      const [child, childDone] = cloneFirstStringNode(
        (value as Record<string, unknown>)[key],
        mutate,
      );
      next[key] = child;
      done = childDone;
    }

    return [next, done];
  }

  return [value, false];
}

function cloneDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => cloneDeep(item)) as T;
  }

  if (isPlainObject(value)) {
    const next: Record<string, unknown> = {};

    for (const key of Object.keys(value)) {
      next[key] = cloneDeep((value as Record<string, unknown>)[key]);
    }

    return next as T;
  }

  return value;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function pickFrom(values: readonly string[], seed: number): string {
  return values[seed % values.length]!;
}
