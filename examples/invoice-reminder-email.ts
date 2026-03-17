import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template =
  '{{company.name}} 提醒你：发票 <Link href="/billing/invoices/{{invoice.id}}">{{invoice.id}}</Link> 金额 {{invoice.amount}} {{invoice.currency}}，到期日 {{invoice.dueDate}}。如已付款可忽略。';

const values = {
  company: { name: "Acme Cloud" },
  invoice: {
    id: "INV-9001",
    amount: 2400,
    currency: "CNY",
    dueDate: undefined,
  },
};

const options = {
  defaultValue: "待确认",
  tags: {
    Link: '<a href="{{attrs.href}}">{{children}}</a>',
  },
};

export const example: ExampleCase = {
  id: "invoice-reminder-email",
  title: "账单提醒邮件",
  summary: "账单邮件正文，演示默认值回退和链接渲染",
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
