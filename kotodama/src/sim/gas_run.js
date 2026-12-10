// 受付係のプログラム（.gs）を、1回の呼び出しぶん動かす。標準入力：{method, body, query}　標準出力：{mime, text}
"use strict";
const fs = require("fs"), vm = require("vm");
const mock = require("./gas_mock.js");
const req = JSON.parse(fs.readFileSync(0, "utf8"));
const ctx = vm.createContext(Object.assign({ console: console }, mock));
vm.runInContext(fs.readFileSync(process.env.GAS_FILE, "utf8"), ctx, { filename: "uketsuke.gs" });
let out;
try {
  out = req.method === "POST" ? ctx.doPost({ postData: { contents: req.body, type: "text/plain" }, parameter: req.query || {} }) : ctx.doGet({ parameter: req.query || {} });
} catch (e) {
  process.stdout.write(JSON.stringify({ crash: String(e && e.stack || e) })); process.exit(0);
}
process.stdout.write(JSON.stringify({ mime: out.mime, text: out.getContent() }));
