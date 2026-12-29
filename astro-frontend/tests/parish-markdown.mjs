import assert from "node:assert/strict";
import { parishMarkdown as render } from "../src/helpers/parish-markdown.ts";

const html = render(
  [
    "## Parish news",
    "",
    "ಪೊಂಪೈ  ",
    "Second line",
    "",
    "**Bold** and *italic* and ~~old~~",
    "",
    "> Quotation",
    "",
    "- Item",
    "  - Child",
    "",
    "1. First",
    "",
    "| A | B |",
    "|---|---|",
    "| 1 | 2 |",
    "",
    "https://pompeichurch.in/",
    "",
    "![Poster](/event-media/poster.jpg)",
  ].join("\n"),
);
for (const part of [
  "<h2>",
  "ಪೊಂಪೈ<br />",
  "<p><strong>Bold",
  "<em>",
  "<del>",
  "<blockquote>",
  "<ul>",
  "<ol>",
  "<table>",
  'href="https://pompeichurch.in/"',
  'alt="Poster"',
])
  assert.ok(html.includes(part), part);
assert.doesNotMatch(
  render(
    "<script>alert(1)</script>\n\n[bad](javascript:alert)\n\n![x](data:text/html,x)",
  ),
  /<script|href="javascript:|src="data:/i,
);
console.log("Bilingual formatting and unsafe markup checks passed");
