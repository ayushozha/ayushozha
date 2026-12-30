import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chart} from './docs/chart.mjs'
import {ember,proof} from './art.mjs'
const days = JSON.parse(readFileSync('docs/days.json'))
const svg = chart(days)
assert.equal(svg.match(/data-index=/g).length,days.length)
assert.equal(chart(days,0,false,true).match(/<polygon/g).length,days.length)
assert(!chart(days,1,true).includes('NaN'))
const sample = chart([['2026-01-01',2],['2026-01-02',3],['2026-01-03',0]])
for (const value of ['5 contributions','2 days','3 · Jan 2']) assert(sample.includes(value))
assert.equal(sample.match(/>2 days</g).length,2)
const current = counts => chart(counts.map((n,i)=>['2026-01-0'+(i+1),n])).split('Current streak').at(-1)
assert.match(current([1,0,0]),/>0 days</)
assert.match(current([0,1]),/>1 day</)
assert.match(current([0,1,2,3]),/>3 days</)

// Each quarter turn exposes a different pair of faces. Interpolate projected
// vertices within it, then swap the drawing order at the axis crossing.
function quarter(q) {
  const frames = new Map()
  let template
  for (let k=0;k<=10;k++) {
    const fraction = Math.max(.00001, Math.min(.99999,k/10))
    template = chart(days,(q+fraction)*Math.PI/2,true,false,(i,color,points)=>{
      const key = i+color
      if (!frames.has(key)) frames.set(key,[])
      frames.get(key).push(points)
    })
  }
  const cells = [...template.matchAll(/<g data-index="(\d+)">.*?<\/g>/g)]
  const faces = cells.map(([cell,i])=>[...cell.matchAll(/<polygon fill="([^"]+)"/g)].map(([,color])=>{
    const points = frames.get(i+color)
    assert.equal(points.length,11)
    return '<polygon fill="'+color+'" points="'+points[0]+'"><animate attributeName="points" begin="'+
      (q*6-2)+'s" dur="24s" repeatCount="indefinite" keyTimes="'+
      points.map((_,k)=>k/40).join(';')+';1" values="'+points.join(';')+';'+points.at(-1)+'"/></polygon>'
  }).join('')).join('\n')
  return '<g visibility="hidden"><animate attributeName="visibility" begin="'+(q*6-2)+
    's" dur="24s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;0.25" values="visible;hidden"/>'+faces+'</g>'
}
const motion = [0,1,2,3].map(quarter).join('')
const animated = svg.replace(/<g data-index=.*<\/g>/, motion)
writeFileSync('docs/still.svg',svg)
writeFileSync('docs/contributions.svg',animated)

// The stat strip and the numbers in the README come from the same saved figures.
const stats = JSON.parse(readFileSync('assets/stats.json'))
const fmt = n => n.toLocaleString('en-US')
const short = n => n<10000 ? fmt(n) : (n/1000).toFixed(1)+'k'
const total = days.reduce((sum,[,n])=>sum+n,0)
const cards = [[short(stats.stars),'GitHub stars','Premiere Pro MCP'],
  [fmt(stats.merged.tensorflow),'merged pull requests','in TensorFlow'],
  [Object.values(stats.merged).filter(Boolean).length,'major projects','merged upstream'],
  [short(total),'contributions','in the last 12 months']]
for (const [file,mobile] of [['assets/proof.svg',false],['assets/proof-mobile.svg',true]]) {
  const strip = proof(ember,cards,mobile)
  for (const [value] of cards) assert(strip.includes('>'+value+'</text>'))
  assert(!/NaN|undefined/.test(strip))
  writeFileSync(file,strip)
}
const numbers = {stars:stats.stars, forks:stats.forks, ...stats.merged}
const found = new Set()
const readme = readFileSync('README.md','utf8')
  .replace(/<!--n:([\w-]+)-->[^<]*<!--\/n-->/g, (_,key)=>{
    assert(Number.isInteger(numbers[key]), 'No saved number for '+key)
    found.add(key)
    return '<!--n:'+key+'-->'+fmt(numbers[key])+'<!--/n-->'
  })
  .replace(/(<img src="\.\/assets\/proof\.svg"[^>]* alt=")[^"]*/, (_,start)=>start+cards.map(card=>card.join(' ')).join('. ')+'.')
assert.equal(found.size, Object.keys(numbers).length)
assert(readme.includes(cards[0].join(' ')+'. '))
writeFileSync('README.md',readme)
