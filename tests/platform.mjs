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

import {defaults,readSettings,benefits} from "../lib/platform/policy.ts";
assert.deepEqual([defaults.free_weekly_credits,defaults.plus_weekly_credits,defaults.free_weekly_downloads,defaults.plus_weekly_downloads,defaults.match_cost,defaults.tournament_cost,defaults.free_watermark],[30,300,4,14,1,15,true]);
const amended=readSettings([{key:"free_weekly_credits",value:41},{key:"plus_weekly_downloads",value:17},{key:"free_watermark",value:false},{key:"match_cost",value:3},{key:"tournament_cost",value:18}]);
assert.deepEqual(benefits(amended).free,["Haftalık 41 kredi ve 4 indirme","Süper Lig ve Classic Arena","Filigransız video"]);
assert.equal(benefits(amended).plus[0],"Haftalık 300 kredi ve 17 indirme");
assert.equal(amended.match_cost,3);assert.equal(amended.tournament_cost,18);
assert.deepEqual(readSettings([{key:"match_cost",value:"0"},{key:"free_weekly_downloads",value:-1},{key:"free_watermark",value:"false"}]),defaults);
console.log("6 commercial policy and pricing checks passed.");
