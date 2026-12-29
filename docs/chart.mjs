const fmt = n => n.toLocaleString('en-US')
const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'
})
const label = day => dateFormat.format(new Date(day))

export function chart(days, angle = .48, log = true, flat = false, collect) {
  const total = days.reduce((sum, [,n]) => sum+n, 0)
  const peak = days.reduce((best,d) => d[1]>best[1] ? d : best)
  let longest = 0, streak = 0
  // The public calendar can roll over before the contributor's local midnight.
  const activeWindow = days.at(-1)[1] ? days : days.slice(0,-1)
  for (const [,n] of activeWindow) {
    streak = n ? streak+1 : 0
    longest = Math.max(longest,streak)
  }
  const offset = new Date(days[0][0]).getUTCDay()
  const weeks = Math.ceil((days.length+offset)/7)
  const week = days.slice(-((days.length+offset-1)%7+1)).reduce((s,d)=>s+d[1],0)
  const c = flat ? 1 : Math.cos(angle), s = flat ? 0 : Math.sin(angle)
  const depth = flat ? 1 : .54
  const scale = Math.min(960/(weeks*Math.abs(c)+7*Math.abs(s)),
    248/(depth*(weeks*Math.abs(s)+7*Math.abs(c))))
  const project = (x,y) => [(x*c-y*s)*scale, (x*s+y*c)*scale*depth]
  const colors = [
    ['#282f38','#192029','#202730'], ['#235334','#123820','#194329'],
    ['#388047','#20552b','#296638'], ['#51ab55','#31753a','#418c44'],
    ['#80db70','#479a44','#61b957']
  ]
  const bars = days.map(([day,n],i)=>{
    const j = i+offset
    const [x,y] = project(Math.floor(j/7)-(weeks-1)/2,j%7-3)
    const t = log ? Math.log1p(n)/Math.log1p(peak[1]||1) : n/(peak[1]||1)
    const h = flat ? 0 : 5+121*t
    const [top,left,right] = colors[!n?0:n<10?1:n<40?2:n<100?3:4]
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>project(u*.48,v*.48))
    const polygon = (points,color) => {
      const coords = points.map(([a,b])=>(500+x+a).toFixed(1)+','+((flat?260:333)+y+b).toFixed(1)).join(' ')
      if (collect) collect(i,color,coords)
      return '<polygon fill="'+color+'" points="'+coords+'"/>'
    }
    const roof = corners.map(([a,b])=>[a,b-h])
    let body = ''
    if (!flat) corners.forEach((p,k)=>{
      const next=(k+1)%4, q=corners[next]
      if (p[0]>q[0]) body+=polygon([p,q,roof[next],roof[k]], k%2?right:left)
    })
    // A fixed back-to-front order within each quadrant also works between keyframes.
    const order = Math.floor(j/7)*Math.sign(s) + j%7*Math.sign(c)
    return {y:order, svg:'<g data-index="'+i+'"><title>'+label(day)+' · '+fmt(n)+'</title>'+body+polygon(roof,top)+'</g>'}
  }).sort((a,b)=>a.y-b.y)
  const text = (x,y,size,value,color='#f0f6fc',weight=400,anchor='start') =>
    '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+value+'</text>'
  const stats = [['This week',fmt(week)],['Best day',fmt(peak[1])+' · '+label(peak[0]).split(',')[0]],
    ['Longest streak',longest+(longest===1?' day':' days')],['Current streak',streak+(streak===1?' day':' days')]]
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 580" font-family="Arial, sans-serif">'+
    '<rect x="1" y="1" width="998" height="578" rx="16" fill="#161b22" stroke="#39414c" stroke-width="2"/>'+
    '<rect x="32" y="33" width="16" height="16" rx="4" fill="#80db70"/>'+
    text(62,51,29,fmt(total)+' contributions','#f0f6fc',700)+
    text(968,49,20,label(days[0][0])+' – '+label(days.at(-1)[0]),'#adb7c3',400,'end')+
    bars.map(b=>b.svg).join('')+
    '<path stroke="#39414c" d="M32 471H968 M245 492v64 M515 492v64 M750 492v64"/>'+
    stats.map(([key,value],i)=>{
      const x=[32,276,546,781][i]
      return text(x,510,20,key,'#adb7c3')+text(x,550,30,value,'#80db70',700)
    }).join('')+'</svg>'
}
