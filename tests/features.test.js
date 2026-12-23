const test=require("node:test");const assert=require("node:assert");const fs=require("fs");
test("features UI present",()=>{const f=fs.readFileSync("features.js","utf8");for(const k of ["retrieve","extractFile","Canvas","onboarded","hiwar.feedback","hiwar.usage","#share=","speechSynthesis"])assert.ok(f.includes(k),k);});
test("server modes/docs/multi-image",()=>{const c=fs.readFileSync("api/chat.js","utf8");for(const k of ["MODE_INSTRUCTIONS","documentContext","safeImages","flash-lite","SECURITY:"])assert.ok(c.includes(k),k);});
test("image generation endpoint removed",()=>{assert.equal(fs.existsSync("api/image.js"),false);});
test("index loads features",()=>{const h=fs.readFileSync("index.html","utf8");assert.ok(h.includes("features.js")&&h.includes("features.css"));});
