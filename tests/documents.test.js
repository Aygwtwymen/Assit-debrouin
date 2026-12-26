const test = require("node:test");
const assert = require("node:assert/strict");
const { chunkText, retrieve } = require("../assets/js/documents");

test("document chunking preserves text and overlaps chunks", () => {
  const text = "a".repeat(1500);
  const chunks = chunkText("notes.txt", text);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].name, "notes.txt");
  assert.equal(chunks[1].text.slice(0, 150), "a".repeat(150));
});

test("document retrieval returns matching excerpts with source markers", () => {
  const chunks = [
    { name: "one.pdf", text: "The water cycle includes evaporation and condensation." },
    { name: "two.pdf", text: "A short section about geometry." }
  ];
  const result = retrieve(chunks, "evaporation");
  assert.match(result, /\[1\] \(one\.pdf\)/);
  assert.doesNotMatch(result, /two\.pdf/);
});
