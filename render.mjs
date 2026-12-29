import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chart} from './docs/chart.mjs'
const days = JSON.parse(readFileSync('docs/days.json'))
const svg = chart(days)
assert.equal(svg.match(/data-index=/g).length,days.length)
assert.equal(chart(days,0,false,true).match(/<polygon/g).length,days.length)
assert(!chart(days,1,true).includes('NaN'))
const sample = chart([['2026-01-01',2],['2026-01-02',3],['2026-01-03',0]])
for (const value of ['5 contributions','2 days','0 days','3 · Jan 2']) assert(sample.includes(value))
writeFileSync('docs/contributions.svg',svg)
