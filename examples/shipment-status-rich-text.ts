import { fill } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template =
  'Hi <Strong>{{user.name}}</Strong>，包裹 <Link href="/shipments/{{shipment.id}}">{{shipment.id}}</Link> 已由 <Carrier code="{{carrier.code}}">{{carrier.name}}</Carrier> 揽收，预计 <Eta>{{shipment.eta}}</Eta> 送达。';

const values = {
  user: { name: "Lin" },
  shipment: {
    id: "SH-7788",
    eta: "今晚 21:00 前",
  },
  carrier: {
    code: "sf",
    name: "顺丰速运",
  },
};

const options = {
  tags: {
    Strong: "<strong>{{children}}</strong>",
    Link: '<a href="{{attrs.href}}">{{children}}</a>',
    Carrier: '<span data-carrier="{{attrs.code}}">{{children}}</span>',
    Eta: "<time>{{children}}</time>",
  },
};

export const example: ExampleCase = {
  id: "shipment-status-rich-text",
  title: "物流状态富文本",
  summary: "物流更新消息，包含标签、属性和文本混排",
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
