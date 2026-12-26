const test = require("node:test");
const assert = require("node:assert/strict");
const { renderMarkdown } = require("../assets/js/markdown");

test("markdown renderer escapes HTML and preserves safe links", () => {
  const html = renderMarkdown('<script>alert(1)</script> [site](https://example.com)');
  assert.doesNotMatch(html, /<script>/i);
  assert.match(html, /&lt;script&gt;/i);
  assert.match(html, /rel="noopener noreferrer"/);
});

test("markdown renderer handles headings, lists, and fenced code", () => {
  const source = "# Title\n- one\n- two\n" + "```js\nconst x = 1;\n```";
  const html = renderMarkdown(source);
  assert.match(html, /<h2>Title<\/h2>/);
  assert.match(html, /<ul>/);
  assert.match(html, /<pre dir="ltr">/);
});
