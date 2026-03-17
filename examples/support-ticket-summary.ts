import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template = {
  subject: "[{{ticket.priority}}] 工单 {{ticket.id}} - {{customer.name}}",
  preview: "{{agent.name}} 将在 {{ticket.slaHours}} 小时内回复，并优先排查{{ticket.topic}}",
  badges: [
    "vip={{customer.vip}}",
    "priority={{ticket.priority}}",
    "messages={{ticket.messageCount}}",
    "reopened={{ticket.reopened}}",
  ],
  actions: {
    open: "/tickets/{{ticket.id}}",
    customer: "/customers/{{customer.id}}",
    assign: "/agents/{{agent.id}}",
  },
};

const values = {
  agent: { id: "A-17", name: "Ada" },
  customer: {
    id: "C-9",
    name: "Lin",
    vip: true,
  },
  ticket: {
    id: "T-2026-2048",
    messageCount: 7,
    priority: "P1",
    reopened: false,
    slaHours: 4,
    topic: "支付失败问题",
  },
};

export const example: ExampleCase = {
  id: "support-ticket-summary",
  title: "客服工单摘要",
  summary: "客服工作台卡片 payload，覆盖 badge 文本和路由链接填充",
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
