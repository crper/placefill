import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template =
  '<Message data-region="{{workspace.region}}"><Strong>{{user.name}}</Strong>，你的工单 <Chip>{{ticket.id}}</Chip> 已更新。</Message>';

const values = {
  workspace: { region: "cn-east" },
  user: { name: "Lin" },
  ticket: { id: "T-2026-2048" },
};

const options = {
  tags: {
    Strong: "<strong>{{children}}</strong>",
    Chip: '<span class="chip">{{children}}</span>',
  },
};

export const example: ExampleCase = {
  id: "unknown-tag-passthrough",
  title: "未知标签透传",
  summary: "未知标签保留原样，同时继续渲染已注册标签和属性",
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
