// Render the entire pixel landscape once at build time. The camera is 720 x 166 pixels.
export function GET() {
  let seed = 739
  function random(limit: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor(seed / 2147483647 * limit)
  }
  let pixels = ""
  let previous = ""
  let path = ""
  function flush() {
    if (path) pixels += `<path fill="${previous}" d="${path}"/>`
    path = ""
  }
  function rect(x: number, y: number, w: number, h: number, color: string, opacity = 1) {
    if (color !== previous || opacity !== 1) flush()
    previous = color
    const box = `M${x} ${y}h${w}v${h}H${x}Z`
    if (opacity === 1) path += box
    else pixels += `<path fill="${color}" opacity="${opacity.toFixed(2)}" d="${box}"/>`
  }
  for (let i = 0; i < 260; i++) {
    const x = random(720), y = random(110)
    const star = ["#f1eeff","#d2aef2","#8589ed","#aaa3e5"][random(4)]
    rect(x,y,1,1,star,.22 + random(68)/100)
    if (i % 19 === 0) {
      rect(x-1,y,3,1,star,.7)
      rect(x,y-1,1,3,star,.7)
      rect(x,y-2,1,5,star,.28)
    }
  }
  for (const [x,y] of [[394,49],[586,19],[177,25]]) {
    for (let j=0; j<16; j++) rect(x+j*2,y-j,2,1,"#cebeff",1-j/16)
  }
  for(let row=-38;row<38;row++) {
    if (row >= 0 && row % 6 < 1 + Math.floor(row/13)) continue
    const width = Math.round(Math.sqrt(38**2 - row**2))
    const tint = ["#fff4ac","#ffe494","#ffd284","#ffb87d","#ff977b","#ff7985","#fc6898","#ea4dad"]
    rect(505-width,86+row,width*2,1,tint[Math.floor((row+38)/10)])
  }
  // Thin banks of illuminated clouds.
  for(const [cx,cy,n] of [[355,72,40],[465,83,48],[538,68,28],[441,97,55],[645,46,72],[689,70,48],[155,72,75],[608,84,70]]) {
    for (let j=0; j<22; j++) {
      const offset = random(n*2)-n
      const h = Math.round(random(9) * (1-Math.abs(offset)/n))
      const w = 3 + random(20)
      rect(cx+offset,cy-h,w,h+1,"#7d3c89",.68)
      rect(cx+offset,cy-h,w,1,"#f278a2",.45)
    }
    rect(cx-n,cy+1,n*2+16,1,"#ff91a5",.5)
    rect(cx-n+13,cy+4,n-1,1,"#f966a4",.7)
  }
  // Ridgelines with sunlit rock faces.
  function ridge(points: number[][], base: number, color: string, highlight:string) {
    let noise = 0
    for (let i=1;i<points.length;i++) {
      const [a,h] = points[i-1], [b,k] = points[i]
      for (let x=a;x<b;x+=2) {
        noise = Math.max(-2, Math.min(2,noise + random(3)-1))
        const y = Math.round(h+(k-h)*(x-a)/(b-a))+noise
        rect(x,y,2,Math.max(1,base-y),color)
        if ((x<505) === (k>h)) {
          rect(x,y,2,random(7)+1,highlight,.6)
          if(random(3) === 0) rect(x,y+random(7)+2,2,random(4)+1,highlight,.52)
        }
      }
    }
  }
  ridge([[0,62],[82,104],[278,97],[346,82],[392,106],[432,78],[448,94],[460,89],[498,116],[551,88],[578,96],[644,65],[720,94]],123,"#73397f","#f987ab")
  ridge([[0,76],[284,100],[340,95],[363,81],[407,112],[439,96],[486,119],[530,112],[582,91],[651,107],[700,76],[720,86]],124,"#42296c","#a8559c")
  ridge([[0,96],[308,112],[370,93],[421,116],[443,112],[461,121],[530,120],[638,90],[720,78]],125,"#281f54","#64418a")
  rect(0,123,720,43,"url(#water)")
  for(let n=0;n<230;n++) {
    const x=300 + random(290), y=123+random(43)
    rect(x,y,random(21)+1,1,"#d45bd1",.13+random(20)/100)
  }
  for(let n=0;n<120;n++) {
    const y=random(43)
    rect(481+random(36)-random(y),y+123,random(26)+3,1,random(2) ? "#ff7097" : "#ffb780",.2+random(50)/100)
  }
  function fir(x: number, y: number, height: number, color: string) {
    rect(x,y-height,1,height,color)
    for(let i=3;i<height*.9;i++) {
      const width = Math.round(i*.24*(.55+.45*((i%8)/7))) + random(2)
      rect(x-width,y-height+i,width*2+1,1,color)
    }
  }
  for(let i=0;i<110;i++) {
    const x = 302+random(151)
    fir(x, x>416 ? 130 : 128,random(7)+4+Math.round((453-x)*.2),"#1e1942")
  }
  for(let i=0;i<42;i++) fir(636+random(87),130,random(53)+27,"#1c1641")
  ridge([[0,85],[246,106],[334,106],[440,132],[461,136],[472,150],[511,160],[554,133],[592,135],[683,123],[720,119]],167,"#15122f","#412555")
  // Silhouettes frame the lake and the monitor.
  for(let i=0;i<36;i++) {
    const x=314+random(127)
    fir(x,152,Math.round((460-x)*.36)+random(16),"#100f28")
  }
  for (const [x,h] of [[639,54],[654,78],[679,67],[694,114],[716,85],[322,74],[409,44],[439,27]]) fir(x,149,h,"#100d29")
  ridge([[0,121],[299,136],[390,135],[441,150],[498,161],[518,151],[550,138],[590,136],[615,137],[636,131],[721,133]],170,"#0d0c20","#271837")
  for (let i=0;i<65;i++) rect(525+random(134),137+random(22),random(15)+1,1,"#874684",random(4)/10)
  flush()
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 166" width="1440" height="332" shape-rendering="crispEdges">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="#101027"/><stop offset=".26" stop-color="#201744"/><stop offset=".50" stop-color="#563079"/><stop offset=".7" stop-color="#eb5d90"/><stop offset="1" stop-color="#ffce89"/>
      </linearGradient>
      <radialGradient id="halo"><stop stop-color="#ffb556"/><stop offset=".4" stop-color="#ff7477" stop-opacity=".75"/><stop offset="1" stop-color="#fe6884" stop-opacity="0"/></radialGradient>
      <linearGradient id="water" x2="0" y2="1"><stop stop-color="#b34896"/><stop offset="1" stop-color="#2d205b"/></linearGradient>
      <linearGradient id="veil"><stop stop-color="#0c0c1b" stop-opacity=".84"/><stop offset=".34" stop-color="#0e0d21" stop-opacity=".91"/><stop offset=".49" stop-color="#100d24" stop-opacity=".63"/><stop offset=".65" stop-color="#0b0a1d" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="720" height="166" fill="url(#sky)"/>
    <circle cx="505" cy="90" r="97" fill="url(#halo)"/>
    ${pixels}
    <rect width="720" height="166" fill="url(#veil)"/>
  </svg>`
  return new Response(svg, {headers: {"Content-Type":"image/svg+xml"}})
}
