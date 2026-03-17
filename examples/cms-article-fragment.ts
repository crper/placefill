import { compile } from "../src/index.js";
import { type ExampleCase, isMainModule, printExample } from "./_shared.js";

const template =
  '<Article><Meta><Pill tone="info">{{article.category}}</Pill><Slug data-slug="{{article.slug}}">{{article.slug}}</Slug></Meta><Lead>{{article.lead}}</Lead><Cta href="{{article.url}}" title="{{article.ctaHint}}">{{article.ctaLabel}}</Cta></Article>';

const options = {
  tags: {
    Article: "<article>{{children}}</article>",
    Meta: "<header>{{children}}</header>",
    Pill: '<span data-tone="{{attrs.tone}}">{{children}}</span>',
    Slug: '<span data-slug="{{attrs.data-slug}}">{{children}}</span>',
    Lead: '<p class="lead">{{children}}</p>',
    Cta: '<a href="{{attrs.href}}" title="{{attrs.title}}">{{children}}</a>',
  },
};

const values = {
  article: {
    category: "Docs",
    slug: "orders-api",
    lead: "一步步完成订单同步配置。",
    url: "/docs/orders-api",
    ctaHint: "Read > docs",
    ctaLabel: "Read the guide",
  },
};

const compiled = compile(template, options);

export const example: ExampleCase = {
  id: "cms-article-fragment",
  title: "CMS 文章片段",
  summary: "CMS 富文本卡片，覆盖属性值包含 > 的场景",
  source: {
    template,
    options,
    values,
  },
  run() {
    return compiled.render(values).value;
  },
};

if (isMainModule(import.meta.url)) {
  printExample(example);
}
