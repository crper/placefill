import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template = {
  headline: "欢迎来到 {{workspace.name}}",
  owner: "{{owner.name}}",
  steps: [
    "连接支付方式 {{tasks.billing}}",
    "邀请同事 {{tasks.invite}}",
    "发布第一个页面 {{tasks.publish}}",
  ],
  resources: [
    {
      label: "快速开始",
      href: "/docs/{{workspace.slug}}/quick-start",
    },
    {
      label: "连接数据源",
      href: "/docs/{{workspace.slug}}/data-source",
    },
  ],
  cta: {
    label: "继续设置",
    href: "/workspaces/{{workspace.id}}/setup",
  },
};

const values = {
  workspace: {
    id: "ws_001",
    name: "Northstar Analytics",
    slug: "northstar-analytics",
  },
  owner: {
    name: "Lin",
  },
  tasks: {
    billing: "Stripe",
    invite: "Ada",
    publish: "实时营收看板",
  },
};

export const example: ExampleCase = {
  id: "onboarding-checklist-message",
  title: "Onboarding 清单消息",
  summary: "新工作区引导消息，覆盖嵌套对象和列表",
  source: {
    template,
    values,
  },
  run() {
    return fill(template, values).value;
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
