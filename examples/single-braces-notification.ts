import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template = {
  header: "Hello {user.name}",
  cta: {
    href: "/workspaces/{workspace.slug}/alerts/{alert.id}",
    label: "查看 {alert.count} 条告警",
  },
  summary: "状态 {alert.level} · owner {owner}",
};

const values = {
  alert: {
    count: 3,
    id: "ALT-9",
    level: "warning",
  },
  owner: "Ada",
  workspace: {
    slug: "northstar",
  },
  user: {
    name: "Lin",
  },
};

const options = {
  format: "single_braces" as const,
};

export const example: ExampleCase = {
  id: "single-braces-notification",
  title: "单大括号通知模板",
  summary: "使用 single_braces 格式渲染通知对象模板",
  source: {
    template,
    values,
    options,
  },
  run() {
    return fill(template, values, options).value;
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
