const test = require("node:test");
const assert = require("node:assert/strict");
const { mergeMessages } = require("../assets/js/cloud-sync");

test("cloud merge preserves repeated identical messages by occurrence", () => {
  const local = [{ role: "user", content: "same" }, { role: "user", content: "same" }];
  const merged = mergeMessages(local, [{ role: "user", content: "same" }, { role: "user", content: "same" }, { role: "user", content: "same" }]);
  assert.equal(merged.length, 3);
});

test("cloud merge deduplicates messages by cloud id", () => {
  const local = [{ role: "assistant", content: "hello", cloudId: "a" }];
  const merged = mergeMessages(local, [{ role: "assistant", content: "hello", cloudId: "a" }, { role: "user", content: "next", cloudId: "b" }]);
  assert.equal(merged.length, 2);
  assert.equal(merged[1].cloudId, "b");
});

test("cloud merge keeps local unsynced messages while adding remote messages", () => {
  const local = [{ role: "user", content: "local draft" }];
  const remote = [{ role: "assistant", content: "remote reply", cloudId: "r1" }];
  const merged = mergeMessages(local, remote);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].content, "local draft");
});
