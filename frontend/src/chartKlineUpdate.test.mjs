// node src/chartKlineUpdate.test.mjs
import assert from "node:assert/strict";
import { mergeCandles } from "./chartKlineUpdate.js";

const bar = (time, close) => ({ time, close });
const times = (rows) => rows.map((r) => `${r.time}:${r.close}`).join(" ");

// Corregge la candela in corso e aggiunge la nuova.
assert.equal(times(mergeCandles([bar(1, 1), bar(2, 1)], [bar(2, 9), bar(3, 9)])), "1:1 2:9 3:9");
// Riempie il buco lasciato dal WebSocket dopo una pausa e tiene la barra più nuova.
assert.equal(times(mergeCandles([bar(1, 1), bar(5, 1)], [bar(2, 9), bar(3, 9), bar(4, 9)])), "1:1 2:9 3:9 4:9 5:1");
console.log("ok");
