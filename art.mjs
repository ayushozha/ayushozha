// Draws the profile artwork as SVG: the cover, the stat strip and the project scenes.
// `node art.mjs` rewrites the cover and the project scenes; render.mjs draws the stat strip.
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const C = Math.cos(Math.PI/6), S = .5
const n = v => String(+v.toFixed(1))
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
const rgb = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
const mix = (a,b,t) => '#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t).toString(16).padStart(2,'0')).join('')
const hue = (t,l,r) => ({t,l,r,hi:mix(t,'#ffffff',.45)})
const FONT = 'font-family="Arial, Helvetica, sans-serif"'

function palette(bg,ink,dim,line,a,b,c) {
  const p = {bg,ink,dim,line,a:hue(...a),b:hue(...b),c:hue(...c)}
  p.slab = {t:mix(bg[1],line,.26), l:mix(bg[1],line,.13), r:mix(bg[0],'#000000',.2), hi:line}
  p.panel = {t:mix(bg[1],ink,.26), l:mix(bg[1],ink,.15), r:mix(bg[1],ink,.07), hi:mix(bg[1],ink,.6)}
  return p
}
// Ember: orange and gold with a teal accent, on navy. docs/chart.mjs uses the same colors.
export const ember = palette(['#0a111f','#17233f'],'#fff8ee','#bcc5da','#7f9cff',
  ['#ffab6e','#f57b3a','#c4521f'],['#ffe28c','#f3ba3c','#c1871a'],['#72f1da','#25c3a7','#128b79'])

function Scene(p, ox, oy, s) {
  const it = []
  let gridSvg = ''
  const bb = [1e9,1e9,-1e9,-1e9]
  const P = (x,y,z=0) => [ox+(x-y)*C*s, oy+(x+y)*S*s-z*s]
  const pt = a => a.map(q=>P(...q).map(n).join(',')).join(' ')
  const track = (a,pad=0) => a.forEach(q => { const [x,y] = P(...q); bb[0]=Math.min(bb[0],x-pad); bb[1]=Math.min(bb[1],y-pad); bb[2]=Math.max(bb[2],x+pad); bb[3]=Math.max(bb[3],y+pad) })
  const api = {
    P, pt, s,
    add(k,svg) { it.push({k,svg}); return api },
    box(x,y,z,w,d,h,c,o={}) {
      const k = o.k ?? x+w/2+y+d/2+z*.05
      track([[x,y,z+h],[x+w,y,z+h],[x,y+d,z+h],[x+w,y+d,z],[x,y+d,z],[x+w,y,z]])
      return api.add(k, `<g${o.op!=null?` opacity="${o.op}"`:''}>`+
        `<polygon points="${pt([[x,y+d,z+h],[x+w,y+d,z+h],[x+w,y+d,z],[x,y+d,z]])}" fill="${c.l}"/>`+
        `<polygon points="${pt([[x+w,y,z+h],[x+w,y+d,z+h],[x+w,y+d,z],[x+w,y,z]])}" fill="${c.r}"/>`+
        `<polygon points="${pt([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]])}" fill="${c.t}"/>`+
        `<polyline points="${pt([[x,y+d,z+h],[x+w,y+d,z+h],[x+w,y,z+h]])}" fill="none" stroke="${o.edge ?? c.hi}" stroke-opacity="${o.eo ?? .75}" stroke-width="1"/></g>`)
    },
    shadow(x,y,w,d,op=.42,k=-60) {
      return api.add(k, `<polygon points="${pt([[x,y,0],[x+w,y,0],[x+w,y+d,0],[x,y+d,0]])}" fill="#000" opacity="${op}" filter="url(#blur)"/>`)
    },
    glow(x,y,z,rx,id,op=1,k=-70) {
      const [cx,cy] = P(x,y,z)
      return api.add(k, `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${rx}" ry="${n(rx*.55)}" fill="url(#${id})" opacity="${op}"/>`)
    },
    poly(points,color,o={}) {
      track(points)
      return api.add(o.k ?? 99, `<polyline points="${pt(points)}" fill="none" stroke="${color}" stroke-width="${o.w ?? 2}" stroke-opacity="${o.op ?? 1}" stroke-linecap="round" stroke-linejoin="round"${o.dash?` stroke-dasharray="${o.dash}"`:''}/>`)
    },
    face(points,fill,o={}) {
      track(points)
      return api.add(o.k ?? 99, `<polygon points="${pt(points)}" fill="${fill}" opacity="${o.op ?? 1}"/>`)
    },
    ball(x,y,z,r,id,o={}) {
      const [cx,cy] = P(x,y,z)
      track([[x,y,z]],r)
      return api.add(o.k ?? x+y+z*.05, `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="url(#${id})"/>`)
    },
    grid(x0,x1,y0,y1,op=.22) {
      let d = ''
      for (let i=x0;i<=x1;i++) { const a=P(i,y0), b=P(i,y1); d += `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}` }
      for (let j=y0;j<=y1;j++) { const a=P(x0,j), b=P(x1,j); d += `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}` }
      gridSvg = `<path d="${d}" stroke="${p.line}" stroke-opacity="${op}" fill="none"/>`
      return api
    },
    text(x,y,z,str,size,fill,o={}) {
      const [tx,ty] = P(x,y,z)
      const m = o.plane==='left' ? [C,S,0,1] : o.plane==='right' ? [C,-S,0,1] : [C,S,-C,S]
      return api.add(o.k ?? 99, `<text transform="matrix(${m.map(v=>+v.toFixed(3)).join(',')},${n(tx)},${n(ty)})" ${FONT} font-size="${size}" font-weight="${o.weight ?? 700}" fill="${fill}" text-anchor="middle">${esc(str)}</text>`)
    },
    // a floating cube with a soft shadow on the floor and a faint stem
    float(x,y,z,sz,c,o={}) {
      api.shadow(x,y,sz,sz,.3)
      api.poly([[x+sz/2,y+sz/2,0],[x+sz/2,y+sz/2,z]],c.t,{w:1,op:.35,dash:'2 4',k:o.k ? o.k-.1 : x+y+sz})
      return api.box(x,y,z,sz,sz,sz,c,o)
    },
    out(tf='') {
      const g = tf ? `<g transform="${tf}">` : '<g>'
      const grid = gridSvg ? `<g mask="url(#fade)">${g}${gridSvg}</g></g>\n` : ''
      return grid+g+it.sort((a,b)=>a.k-b.k).map(i=>i.svg).join('\n')+'</g>'
    },
    fit(x0,y0,x1,y1,max=1.7) {
      const k = Math.min((x1-x0)/(bb[2]-bb[0]),(y1-y0)/(bb[3]-bb[1]),max)
      const tx = (x0+x1)/2-(bb[0]+bb[2])/2*k, ty = (y0+y1)/2-(bb[1]+bb[3])/2*k
      return api.out(`translate(${n(tx)} ${n(ty)}) scale(${+k.toFixed(3)})`)
    }
  }
  return api
}

function frame(p,w,h,inner,o) {
  const [fx,fy,fr] = o.fade ?? [w*.55,h*.6,Math.max(w,h)*.5]
  const rg = (id,c) => `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
  const bl = (id,c) => `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop stop-color="${c.hi}"/><stop offset=".5" stop-color="${c.t}"/><stop offset="1" stop-color="${c.r}"/></radialGradient>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(o.title)}</title><desc id="d">${esc(o.desc)}</desc>
${o.style ? `<style>${o.style}</style>` : ''}<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.bg[1]}"/><stop offset="1" stop-color="${p.bg[0]}"/></linearGradient>
${rg('ga',p.a.l)}${rg('gb',p.b.l)}${rg('gc',p.c.l)}${bl('ba',p.a)}${bl('bb',p.b)}${bl('bc',p.c)}
<linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="${mix(p.ink,p.a.t,.5)}"/></linearGradient>
<filter id="blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${o.blur ?? 7}"/></filter>
<radialGradient id="fg" gradientUnits="userSpaceOnUse" cx="${n(fx)}" cy="${n(fy)}" r="${n(fr)}"><stop stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
<mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#fg)"/></mask>
<clipPath id="clip"><rect width="${w}" height="${h}" rx="14"/></clipPath>
</defs>
<g clip-path="url(#clip)"><rect width="${w}" height="${h}" fill="url(#bg)"/>
${inner}
</g></svg>
`
}
const label = (p,str) => `<text x="32" y="38" ${FONT} font-size="12" font-weight="700" letter-spacing="2.2" fill="${p.dim}">${esc(str)}</text>`

// ---------- cover ----------
// The core and the stray cubes drift slowly, and hold still for people who prefer reduced motion.
const DRIFT = '.drift{animation:drift 7s ease-in-out infinite}.s1{animation-duration:9s;animation-delay:-3s}'+
  '.s2{animation-duration:8s;animation-delay:-5s}.s3{animation-duration:10s;animation-delay:-1s}'+
  '.s4{animation-duration:11s;animation-delay:-6s}@keyframes drift{50%{transform:translateY(-8px)}}'+
  '@media (prefers-reduced-motion:reduce){.drift{animation:none}}'
export function hero(p) {
  const at = [952, 116, 25]
  const sc = Scene(p, ...at)
  sc.grid(-10,20,-10,20,.2)
  sc.glow(5,5,-.5,360,'ga',.95)
  sc.glow(9,2,0,200,'gc',.6)
  sc.add(-65, `<polygon points="${sc.pt([[1.2,1.2,-.5],[11.2,1.2,-.5],[11.2,11.2,-.5],[1.2,11.2,-.5]])}" fill="#000" opacity=".5" filter="url(#blur)" transform="translate(0 26)"/>`)
  sc.box(0,0,-.5,10,10,.5,p.slab,{k:-50,edge:p.a.t})
  // links on the deck from the core to each module
  for (const pts of [[[6,2.5,.02],[4.5,2.5,.02]],[[7.5,4,.02],[7.5,5.2,.02],[3.4,5.2,.02],[3.4,6.3,.02]],[[7.9,5.2,.02],[7.9,6,.02]]])
    sc.poly(pts,p.b.t,{w:1.5,op:.6,dash:'3 5',k:-40})
  // data towers (back)
  const H = [[4.3,3.4,2.4],[3.3,2.5,1.6],[2.3,1.5,.8]]
  for (let j=0;j<3;j++) for (let i=0;i<3;i++)
    sc.box(.9+i*1.15,.9+j*1.15,0,.85,.85,H[j][i], H[j][i]>3 ? p.b : p.a)
  // chip (right)
  sc.box(6,1,0,3,3,.45,p.c)
  sc.box(6.45,1.45,.45,2.1,2.1,.22,p.panel)
  // timeline (front left)
  const lanes = [[6.3,[[.8,2,'a'],[3,1.3,'c'],[4.5,1.5,'b']]],[7.5,[[1.4,2.5,'b'],[4.1,1.9,'a']]],[8.7,[[.8,1.1,'c'],[2.1,2.9,'a'],[5.2,.8,'b']]]]
  for (const [y,clips] of lanes) for (const [x,w,h] of clips) sc.box(x,y,0,w,.8,.38,p[h])
  // document (front right)
  sc.box(6.7,6,0,2.5,3.2,.28,p.panel)
  ;[1.7,1.2,1.9,.9,1.5].forEach((len,r) => sc.box(7,6.35+r*.54,.28,len,.2,.06,r===0?p.a:r===3?p.c:{t:p.dim,l:p.dim,r:p.dim,hi:p.dim},{eo:0}))
  sc.text(7.95,9.05,.3,'</>',17,p.ink,{k:20,weight:800})
  // floating core: the glow and the stem stay put, the cube and its orbit drift
  sc.glow(7.5,2.5,3,120,'gb',1,150)
  sc.poly([[7.5,2.5,.7],[7.5,2.5,2.3]],p.b.t,{w:1.5,op:.6,dash:'2 5',k:152})
  const [cx,cy] = sc.P(7.5,2.5,3.05)
  const core = Scene(p, ...at)
  core.add(1, `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="78" ry="27" fill="none" stroke="${p.b.hi}" stroke-opacity=".55" stroke-width="1.5" transform="rotate(-14 ${n(cx)} ${n(cy)})"/>`)
  core.box(6.75,1.75,2.3,1.5,1.5,1.5,p.b,{k:2})
  core.add(3, `<circle cx="${n(cx+78*Math.cos(-.24))}" cy="${n(cy+78*Math.sin(-.24)-2)}" r="5" fill="url(#bc)"/>`)
  const stray = (cls,...box) => `<g class="drift ${cls}">${Scene(p, ...at).box(...box).out()}</g>`
  const floating = `<g class="drift">${core.out()}</g>`+
    stray('s1',12.4,2.2,2.2,.8,.8,.8,p.c)+stray('s2',-2.4,6.4,2.9,.65,.65,.65,p.a)+
    stray('s3',6.2,12.6,1.2,.55,.55,.55,p.b)+stray('s4',11.2,-2.2,3.6,.5,.5,.5,p.a,{op:.8})

  // extruded name
  const depth = 11
  const xt = (x,y,str) => {
    let g = ''
    for (let i=depth;i>=1;i--) g += `<text x="${x+i*.9}" y="${y+i*.9}" fill="${mix(p.a.l,p.a.r,i/depth)}" stroke="${mix(p.a.l,p.a.r,i/depth)}" stroke-width=".6">${str}</text>`
    return g + `<text x="${x}" y="${y}" fill="url(#ink)">${str}</text>`
  }
  const dot = `<tspan fill="${p.c.t}">.</tspan>`
  const mini = Scene(p, 76, 43, 9).box(0,0,0,1,1,1,p.b).out()
  const text = `<g ${FONT}>
${mini}
<text x="96" y="54" fill="${p.dim}" font-size="14" font-weight="700" letter-spacing="2.5">PRODUCT BUILDER</text>
<g font-size="128" font-weight="800" letter-spacing="-8">${xt(63,182,'AYUSH')}
${(() => { let g=''; for (let i=depth;i>=1;i--) g += `<text x="${65+i*.9}" y="${298+i*.9}" fill="${mix(p.a.l,p.a.r,i/depth)}" stroke="${mix(p.a.l,p.a.r,i/depth)}" stroke-width=".6">OJHA<tspan fill="${mix(p.c.l,p.c.r,i/depth)}" stroke="${mix(p.c.l,p.c.r,i/depth)}">.</tspan></text>`; return g + `<text x="65" y="298" fill="url(#ink)">OJHA${dot}</text>` })()}</g>
<text x="71" y="358" fill="${p.ink}" font-size="29" letter-spacing="-.6">From idea to working system.</text>
<text x="72" y="398" fill="${p.dim}" font-size="12" font-weight="700" letter-spacing="1.6">AI SYSTEMS · DEVELOPER TOOLS · EXPERIMENTS</text>
</g>`
  return frame(p,1280,430,sc.out()+'\n'+floating+'\n'+text,{style:DRIFT, title:'Ayush Ojha. From idea to working system.',
    desc:'A three-dimensional cover. The name in raised block letters beside a floating platform holding data towers, a chip, a video timeline, a document and a glowing core.',
    fade:[930,250,560]})
}

// ---------- stat strip ----------
// Four raised cards: in a row, or two by two for phones. Each stat is [number, label, detail].
export function proof(p, stats, mobile) {
  const w = mobile ? 220 : 290, h = 128
  let s = ''
  stats.forEach(([num,l1,l2],i) => {
    const x = mobile ? 10+(i%2)*240 : 30+i*310, y = mobile ? 12+(i>>1)*156 : 24
    const c = [p.a,p.b,p.c,p.a][i]
    s += `<rect x="${x}" y="${y+13}" width="${w}" height="${h}" rx="16" fill="${c.r}"/>`+
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${p.panel.l}" stroke="${c.t}" stroke-opacity=".7" stroke-width="1.5"/>`
    const sc = mobile ? Scene(p, x+178, y+46, 8) : Scene(p, x+58, y+56, 11)
    if (i===0) sc.box(0,0,0,2.5,2.5,2.5,c)
    if (i===1) [0,1,2].forEach(k => sc.box(0,0,k*.95,2.6,2.6,.6,c,{k}))
    if (i===2) [[0,0,1.1],[1.4,0,2],[0,1.4,2.6],[1.4,1.4,1.5]].forEach(([a,b,hh]) => sc.box(a,b,0,1.15,1.15,hh,c))
    if (i===3) [1,1.9,2.9].forEach((hh,k) => sc.box(k*1.3-.4,1.3-k*.05,0,1,1,hh,c))
    const tx = x+(mobile ? 18 : 112)
    s += sc.out()+
      `<g ${FONT}><text x="${tx}" y="${y+62}" font-size="46" font-weight="800" letter-spacing="-1.5" fill="${p.ink}">${esc(num)}</text>`+
      `<text x="${tx+1}" y="${y+89}" font-size="15" font-weight="700" fill="${c.t}">${esc(l1)}</text>`+
      `<text x="${tx+1}" y="${y+109}" font-size="13" fill="${p.dim}">${esc(l2)}</text></g>`
  })
  return frame(p, mobile ? 480 : 1280, mobile ? 322 : 190, s,
    {title:'Profile numbers', desc:stats.map(([a,b,c])=>`${a} ${b}, ${c}`).join('. ')+'.'})
}

// ---------- project scenes (800 by 280), keyed by file name ----------
const cards = {
  premiere: ['CREATIVE TOOLS','Creative tools. A film editing timeline in three dimensions.','An editing deck with stacked colored video clips, an audio track, a glass playhead and a floating preview screen.', (p) => {
    const sc = Scene(p, 462, 60, 17)
    sc.grid(-14,30,-14,30).glow(7,4.5,0,300,'ga',.9)
    sc.shadow(1,1,14,9,.5).box(0,0,-.35,14,9,.35,p.slab,{k:-50,edge:p.a.t})
    const lanes = [[1.2,[[1,3.2,'a',.6],[4.6,2.1,'b',.6],[7.1,3.9,'a',.6],[11.4,1.8,'c',.6]]],[3.4,[[1.9,4.1,'b',.6],[6.4,2.5,'c',.6],[9.3,3.6,'b',.6]]]]
    for (const [y,clips] of lanes) for (const [x,w,h,z] of clips) sc.box(x,y,0,w,1.5,z,p[h])
    sc.box(1,5.9,0,12.2,1.9,.22,p.panel)
    for (let i=0;i<23;i++) sc.box(1.3+i*.5,6.5,.22,.26,.7,.25+Math.abs(Math.sin(i*1.7)*1.1),p.c,{eo:.3})
    sc.box(8.5,-.4,0,.1,9.8,1.7,{t:p.ink,l:p.ink,r:p.ink,hi:p.ink},{op:.22,k:400})
    sc.poly([[8.55,-.4,1.7],[8.55,9.4,1.7]],p.ink,{w:2,k:401})
    sc.box(8.25,-.8,1.7,.6,.6,.3,p.c,{k:402})
    // preview screen, front left
    sc.shadow(-3,9.2,1.2,5.2,.4)
    sc.box(-2.8,9.2,.8,.3,5.2,3.4,{t:p.panel.t,l:p.panel.l,r:mix(p.bg[1],p.b.l,.5),hi:p.b.hi},{k:500})
    sc.face([[-2.5,12.6,3.3],[-2.5,12.6,1.7],[-2.5,11,2.5]],p.ink,{k:501,op:.95})
    sc.float(17.6,.6,2.3,1.2,p.c,{k:600})
    sc.float(14.6,10.6,1.2,.7,p.b,{k:601})
    return sc
  }],
  unified: ['RUNTIME RESEARCH','Runtime research. One checkpoint, many possible futures.','One large block on the left branches into a field of smaller floating cubes at different heights.', (p) => {
    const sc = Scene(p, 380, 70, 17)
    sc.grid(-14,30,-14,30).glow(9,5,0,320,'gb',.8)
    sc.shadow(-.2,3.2,3.4,3.4,.5).box(0,3,0,3,3,3,p.a)
    sc.box(.75,3.75,3,1.5,1.5,.18,p.panel,{k:8})
    const zs = [.4,1.5,.2,2.1,.9, 1.8,.3,1.2,.1,2.4, .6,2.2,.8,1.6,.2, 1.3,.2,1.9,.7,1.1]
    for (let j=0;j<4;j++) for (let i=0;i<5;i++) {
      const x = 6.4+i*2, y = -.3+j*2.3, z = zs[j*5+i], h = (i+j*2)%5===3 ? p.c : (i+j)%2 ? p.b : p.panel
      sc.poly([[3,4.5,.02],[4.6,4.5,.02],[4.6,y+.55,.02],[x,y+.55,.02]],p.b.t,{w:1,op:.3,k:-40})
      sc.shadow(x,y,1.1,1.1,.3)
      sc.box(x,y,z,1.1,1.1,1.1,h,{k:x+y+1.1+z*.05})
    }
    return sc
  }],
  markdown: ['DOCUMENT SYSTEMS','Document systems. Layered pages with math and diagrams.','Three floating sheets. The top sheet carries text lines, a raised formula block and a small diagram of linked blocks.', (p) => {
    const sc = Scene(p, 430, 72, 17)
    sc.grid(-14,30,-14,30).glow(5,5,0,300,'gc',.8)
    sc.shadow(.6,.6,7.4,9.4,.5)
    ;[0,1,2].forEach(k => sc.box(.4+k*.3,.4+k*.3,k*1.5,7,9,.16,k===2?p.panel:p.slab,{k:k*10,edge:k===2?p.ink:p.line}))
    const z = 3.16
    sc.box(1.7,1.6,z,3.6,.5,.07,p.a,{k:30})
    ;[4.8,5.2,3.9].forEach((len,r) => sc.box(1.7,2.7+r*.7,z,len,.24,.05,p.slab,{k:31,eo:0}))
    sc.box(1.7,5.2,z,2.6,1.5,.45,p.b,{k:32})
    sc.text(3,6.2,z+.47,'E = mc²',11,p.bg[0],{k:33})
    sc.poly([[5.4,5.6,z+.05],[6.6,5.6,z+.05],[6.6,7.6,z+.05]],p.c.t,{w:1.5,k:34})
    ;[[5,5.2],[6.2,5.2],[6.2,7.3]].forEach(([x,y]) => sc.box(x,y,z,.8,.8,.5,p.c,{k:35+x+y}))
    ;[4.4,3.2].forEach((len,r) => sc.box(1.7,7.4+r*.7,z,len,.24,.05,p.slab,{k:31,eo:0}))
    sc.float(11.5,1.5,2,1.1,p.a,{k:600}).float(-3.5,6.5,1.6,.8,p.b,{k:601}).float(12.8,7.5,.9,.7,p.c,{k:602})
    return sc
  }],
  analytics: ['PRODUCT ANALYTICS','Product analytics. Events rising into insight.','A platform of rising three-dimensional columns in two rows with a trend line above them. Decorative, no reported metrics.', (p) => {
    const sc = Scene(p, 440, 78, 17)
    sc.grid(-14,30,-14,30).glow(7,4,0,300,'ga',.9)
    sc.shadow(1,1,13,8,.5).box(0,0,-.35,13,8,.35,p.slab,{k:-50,edge:p.a.t})
    const hs = [1,1.7,1.4,2.5,2.2,3.3,3.1,4.2]
    hs.forEach((h,i) => sc.box(1+i*1.4,1.2,0,1,1.2,h,p.a))
    hs.forEach((h,i) => sc.box(1+i*1.4,4.4,0,1,1.2,h*.5+.3,p.b))
    sc.poly(hs.map((h,i) => [1.5+i*1.4,1.8,h+.9]),p.c.t,{w:2.5,k:500})
    hs.forEach((h,i) => sc.ball(1.5+i*1.4,1.8,h+.9,4.5,'bc',{k:501}))
    ;[2.5,5,7.5].forEach((y,i) => { sc.shadow(-4.5,y+3,1.1,1.1,.3); sc.box(-4.5,y+3,.5,1.1,1.1,1.1,[p.c,p.b,p.a][i],{k:600+i}); sc.poly([[-3.4,y+3.55,.02],[-.8,y+3.55,.02],[-.8,6.4,.02],[0,6.4,.02]],p.b.t,{w:1.2,op:.5,dash:'3 4',k:-40}) })
    sc.float(15.5,2,2.4,.9,p.c,{k:700})
    return sc
  }],
  'code-arena': ['SPATIAL EXPERIMENTS','Spatial experiments. A code review arena.','A ring of blocks around a raised platform where two cubes face each other across a beam of light.', (p) => {
    const sc = Scene(p, 400, 56, 16)
    sc.grid(-14,30,-14,30).glow(6.5,6.5,0,300,'gb',.85)
    for (let i=0;i<16;i++) {
      const t = i/16*Math.PI*2, x = 6.5+Math.cos(t)*6.2-.55, y = 6.5+Math.sin(t)*6.2-.55
      sc.shadow(x+.2,y+.2,1.1,1.1,.3).box(x,y,0,1.1,1.1,i%2?1.3:2.1,i%4===0?p.a:i%2?p.slab:p.panel)
    }
    sc.box(4.3,4.3,0,4.4,4.4,.35,p.slab,{edge:p.b.t,k:12.9})
    sc.box(4.7,6.1,.35,1.2,1.2,1.2,p.b,{k:13})
    sc.box(7.1,6.1,.35,1.2,1.2,1.2,p.c,{k:13.2})
    sc.poly([[5.9,6.7,1.1],[7.1,6.7,1.1]],p.ink,{w:2.5,op:.9,k:13.1})
    sc.glow(6.5,6.5,3.4,60,'ga',1,700).box(5.95,5.95,2.9,1.1,1.1,1.1,p.a,{k:701})
    return sc
  }],
  lifegraph: ['CONNECTED LIFE','Connected life. Decisions linked in a planning graph.','Cubes floating at different heights joined by lines, with one bright path running through them.', (p) => {
    const sc = Scene(p, 410, 66, 17)
    sc.grid(-14,30,-14,30).glow(6,5,0,300,'gc',.8)
    const N = [[0,5,1.2,'a',1.3],[3.2,1.5,2.6,'panel',1],[3.6,6.5,.6,'b',1.1],[6.8,3.8,2,'c',1.5],[7.4,8.6,1,'panel',1],[10.4,1,1.1,'b',1],[10.8,6,2.7,'c',1.2],[14,3.6,1.5,'a',1.3],[-3,9.5,.5,'panel',.9],[13.6,9,.4,'panel',.9]]
    const E = [[0,1],[0,2],[1,3],[2,3],[2,4],[3,5],[3,6],[4,6],[5,7],[6,7],[8,2],[9,6]], HOT = ['0-2','2-3','3-6','6-7']
    const ctr = ([x,y,z,,s]) => [x+s/2,y+s/2,z+s/2]
    E.forEach(([a,b]) => { const hot = HOT.includes(a+'-'+b); sc.poly([ctr(N[a]),ctr(N[b])],hot?p.c.t:p.line,{w:hot?3:1.4,op:hot?1:.5,k:Math.min(N[a][0]+N[a][1],N[b][0]+N[b][1])+.6}) })
    N.forEach(([x,y,z,h,s]) => { sc.shadow(x,y,s,s,.3); sc.poly([[x+s/2,y+s/2,0],[x+s/2,y+s/2,z]],p.line,{w:1,op:.35,dash:'2 4',k:x+y+s-.2}); sc.box(x,y,z,s,s,s,p[h],{k:x+y+s}) })
    return sc
  }],
  cryobrain: ['QUANTUM EXPERIMENTS','Quantum experiments. A qubit lattice on stacked hardware.','A chip carrying a grid of glowing spheres floats above two smaller plates joined by pillars.', (p) => {
    const sc = Scene(p, 420, 96, 17)
    sc.grid(-14,30,-14,30).glow(4.5,4.5,1,300,'gb',.9)
    sc.shadow(1.5,1.5,6.5,6.5,.55)
    sc.box(2.6,2.6,0,3.8,3.8,.3,p.slab,{k:1,edge:p.a.t})
    ;[[2.9,2.9],[5.8,2.9],[2.9,5.8],[5.8,5.8]].forEach(([x,y],i) => sc.box(x,y,.3,.3,.3,1.3,p.a,{k:2+i*.01}))
    sc.box(1.6,1.6,1.6,5.8,5.8,.3,p.slab,{k:3,edge:p.a.t})
    ;[[1.9,1.9],[6.8,1.9],[1.9,6.8],[6.8,6.8]].forEach(([x,y],i) => sc.box(x,y,1.9,.3,.3,1.3,p.a,{k:4+i*.01}))
    sc.box(0,0,3.2,9,9,.4,p.panel,{k:5,edge:p.b.t})
    for (let j=0;j<5;j++) for (let i=0;i<5;i++) {
      const x = 1.1+i*1.7, y = 1.1+j*1.7
      if (i<4) sc.poly([[x,y,3.62],[x+1.7,y,3.62]],p.line,{w:1,op:.5,k:6})
      if (j<4) sc.poly([[x,y,3.62],[x,y+1.7,3.62]],p.line,{w:1,op:.5,k:6})
      sc.ball(x,y,3.85,(i+j)%2?5:7,(i===3&&j===1)?'bc':(i+j)%2?'bb':'ba',{k:7+(x+y)*.01})
    }
    sc.glow(12.5,2,3,50,'gc',1,700).float(12,1.5,2.6,1,p.c,{k:701})
    sc.poly([[12,2,3.1],[6.2,2.8,3.9]],p.c.t,{w:1.5,op:.8,dash:'3 4',k:702})
    sc.float(-4,6,1.4,.8,p.a,{k:703})
    return sc
  }],
}
export const card = (p,key) => { const [lab,title,desc,fn] = cards[key]; return frame(p,800,280,fn(p).fit(150,28,778,262)+'\n'+label(p,lab),{title,desc,fade:[420,160,470]}) }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync('assets/profile-hero.svg', hero(ember))
  for (const key of Object.keys(cards)) writeFileSync('assets/projects/'+key+'.svg', card(ember,key))
}
