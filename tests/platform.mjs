import assert from "node:assert/strict";
import {rangeFor} from "../lib/platform/ranges.ts";

// 31 Dec 2026, 23:30 UTC is 1 Jan in Istanbul.
const now=Date.parse("2026-12-31T23:30:00Z");
assert.deepEqual(rangeFor("today",undefined,undefined,now),{from:"2026-12-31T21:00:00.000Z",to:"2027-01-01T21:00:00.000Z"});
assert.equal(rangeFor("week",undefined,undefined,now).from,"2026-12-27T21:00:00.000Z");
assert.equal(rangeFor("lastmonth",undefined,undefined,now).from,"2026-11-30T21:00:00.000Z");
assert.equal(rangeFor("year",undefined,undefined,now).from,"2026-12-31T21:00:00.000Z");
assert.equal(rangeFor("custom","2026-12-31","2027-01-01",now).to,"2027-01-01T21:00:00.000Z");
assert.equal(rangeFor("custom","2027-01-01","2026-12-30",now),null);
assert.equal(rangeFor("custom","aralık","ocak",now),null);
console.log("7 reporting-period checks passed.");

