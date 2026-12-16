export function room(s,off=false){
 const has=i=>s.room.includes(i),wood='#915f43',fabric=has(0)?'#ceb39e':'#8b9b84'
 return `<div class="scene ${off?'off':''}"><svg viewBox="0 0 610 410" preserveAspectRatio="xMidYMid slice" width="100%" role="img" aria-label="月光下的卧室">
 <defs><linearGradient id="sky3" x2="0" y2="1"><stop stop-color="#37456c"/><stop offset="1" stop-color="#bf99a3"/></linearGradient>
<linearGradient id="quilt" x2=".3" y2="1"><stop stop-color="#f4ead3"/><stop offset=".65" stop-color="${fabric}"/><stop offset="1" stop-color="#687560"/></linearGradient>
<filter id="depth" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="5" dy="9" stdDeviation="7" flood-color="#47291b" flood-opacity=".25"/></filter>
 <linearGradient id="wall" x2=".9" y2=".45"><stop stop-color="${has(2)?'#ca9483':'#b2b8a6'}"/><stop offset="1" stop-color="${has(2)?'#f6ccb3':'#f1dfc1'}"/></linearGradient>
 <radialGradient id="light"><stop stop-color="#fff6bc"/><stop offset="1" stop-color="#ffd482" stop-opacity="0"/></radialGradient>
 <filter id="grain"><feTurbulence baseFrequency=".54" numOctaves="3"/></filter>
 <pattern id="rain" width="25" height="39" patternUnits="userSpaceOnUse"><path d="M12 9l-5 12" stroke="white" opacity=".5"/></pattern>
 <pattern id="snow" width="34" height="41" patternUnits="userSpaceOnUse"><circle cx="18" cy="13" r="2" fill="white"/></pattern></defs>
 <path fill="url(#wall)" d="M0 0H610V410H0Z"/>
 <path fill="#ae8162" d="M0 307H610V410H0Z"/>
 ${Array.from({length:12},(_,i)=>`<path d="M${i*60} 307l${i*11-60} 103" stroke="#926a50"/>`).join('')}
 <path d="M0 307H610" stroke="#f2dfc3" stroke-width="12"/>
 <rect filter="url(#depth)" x="61" y="30" width="219" height="196" rx="5" fill="#fff1d6"/>
 <path fill="url(#sky3)" d="M71 40H270V216H71Z"/>
 <circle cx="198" cy="96" r="33" fill="#fff5cd"/>
 <g fill="#283953">${Array.from({length:12},(_,i)=>`<rect x="${71+i*16}" y="${126+i*23%36}" width="16" height="54"/><rect x="${74+i*16}" y="${129+i*23%36}" width="3" height="5" fill="#ffdf9a"/>`).join('')}</g><path fill="#728798" d="M71 150Q110 122 190 165L270 133V216H71"/>
 <path fill="#344c50" d="M71 169Q156 209 270 157V216H71"/>
 ${s.decor==='星光'?'<text x="106" y="87" fill="white">✦　·</text><text x="139" y="135" fill="white">✧</text>':s.decor==='飞鸟'?'<path d="M114 93q9 0 14 7q3-9 14-10" stroke="white" fill="none"/>':''}
 <rect x="71" y="40" width="199" height="176" fill="${has(3)?'url(#snow)':has(11)?'url(#rain)':'none'}"/>
 <path stroke="#f9e8d1" stroke-width="6" d="M164 40V216M71 143H270"/>
 <path stroke="#735641" stroke-width="6" d="M25 22H316"/>
 <path class="curtain" filter="url(#depth)" fill="${has(1)?'#e8b889':'#f3ead3'}" d="M37 23H104Q90 104 67 149L90 256H17ZM238 23H299L318 253H257L275 146Q245 100 238 23"/>
 <rect filter="url(#depth)" x="391" y="51" width="95" height="112" fill="#fff1d9" stroke="#896548" stroke-width="6"/>
 <circle cx="438" cy="96" r="24" fill="#d99a70"/><path d="M402 151V111Q438 125 475 105V151" fill="#879b8b"/>
 <ellipse cx="305" cy="365" rx="221" ry="32" fill="#eedbc0"/>
 ${has(6)?'<ellipse cx="305" cy="365" rx="198" ry="23" fill="none" stroke="#aa7151" stroke-width="7"/>':''}
 <rect filter="url(#depth)" x="224" y="199" width="260" height="133" rx="18" fill="${wood}"/>
 <rect x="134" y="294" width="330" height="60" rx="9" fill="#775237"/>
 <path fill="#fff4db" d="M137 300L225 244L482 244L457 312H133Z"/>
 <g filter="url(#depth)" fill="#fffaec" stroke="#ddc8ae" stroke-width="3"><rect x="237" y="215" width="107" height="52" rx="18"/><rect x="347" y="215" width="110" height="52" rx="18"/></g>
 <path filter="url(#depth)" fill="url(#quilt)" d="M204 258H477L464 329Q447 346 413 336H132Q118 306 146 290Z"/>
 <path d="M143 296H423L469 262M420 303L414 331" stroke="#fff8de" opacity=".45" stroke-width="5" fill="none"/>
 <path filter="url(#depth)" fill="#875f43" d="M490 269H603V337H490Z"/><rect x="483" y="258" width="126" height="14" rx="5" fill="#ba8862"/>
 <circle cx="547" cy="197" r="113" fill="url(#light)" class="glow"/>
 <path stroke="#655042" stroke-width="7" d="M545 201V253M519 254H571"/>
 <path fill="${has(7)?'#fcb856':'#fff0ba'}" d="M520 153H570L584 208H505Z"/>
 ${has(4)?'<path d="M67 314Q42 233 64 175M63 278L104 203" stroke="#435e40" stroke-width="5"/><path d="M60 244Q-10 239 25 192Q63 194 60 244M61 215Q39 151 77 158Q95 185 61 215M75 260Q64 177 126 193Q131 235 75 260" fill="#546e52"/><path d="M30 275H101L91 338H41Z" fill="#cb8059"/>':''}
 ${has(5)?'<g class="cat" fill="#bb7246"><ellipse cx="320" cy="272" rx="39" ry="16"/><path d="M273 272L272 248L286 258L300 249L304 273Q290 291 273 272Z"/></g><path d="M277 269l7 1m6 0l7-1M319 283q44 8 40-14" stroke="#643f2c" fill="none" stroke-width="3"/>':''}
 ${has(8)?'<rect x="497" y="236" width="18" height="22" fill="ivory"/>':''}
 ${has(9)?'<text x="93" y="214" font-size="34" fill="white">✿</text>':''}
 ${has(10)?'<path d="M579 257v-19h11v19" fill="#fdf0de"/><circle cx="584" cy="232" r="5" fill="#ffc16a"/>':''}
 ${s.starlight?'<path d="M330 20Q405 60 555 24" fill="none" stroke="#875f43"/><text x="344" y="48" fill="#fff4b6" font-size="21">✧　✦　✧　✦　✧</text>':''}
 <rect width="610" height="410" filter="url(#grain)" opacity=".11"/></svg></div>`
}



