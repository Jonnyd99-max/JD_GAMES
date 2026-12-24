// Original local vector illustrations for JD Golf. The tier palette gives
// every upgrade a visible identity without remote images or extra requests.
const tiers=['#cbd5e1','#c58c57','#6cb8e6','#6ee7b7','#f4c66b'];
let seq=0;
export function itemArt(kind,tier=0){
 const color=tiers[Math.min(Math.max(tier,0),4)]||tiers[0],id='gfa'+(++seq);
 const fill='url(#'+id+'-metal)',fabric='url(#'+id+'-fabric)';
 const common=`<defs><linearGradient id="${id}-metal" x2=".8" y2="1"><stop stop-color="#fff"/><stop offset=".34" stop-color="${color}"/><stop offset=".62" stop-color="#445765"/><stop offset="1" stop-color="#15232b"/></linearGradient><linearGradient id="${id}-fabric" x2=".8" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#253c42"/></linearGradient><radialGradient id="${id}-bg"><stop stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="#101d24" stop-opacity="0"/></radialGradient></defs><ellipse cx="100" cy="68" rx="94" ry="66" fill="url(#${id}-bg)"/><path d="M35 116Q100 103 165 116Q100 130 35 116" fill="#000" opacity=".28"/>`;
 let shape='';
 if(['driver','wood','iron','wedge','putter'].includes(kind)){
   const shaft='<path d="M138 16 78 94" stroke="#7b8a93" stroke-width="5" stroke-linecap="round"/><path d="M138 16 119 41" stroke="#17212b" stroke-width="11" stroke-linecap="round"/><path d="M137 17 120 39" stroke="#536270" stroke-width="2" stroke-dasharray="2 3"/>';
   const head={
     driver:`<path d="M80 82Q69 71 49 76Q30 81 29 98Q29 112 56 113Q78 113 86 95Z" fill="${fill}" stroke="#94a3b8" stroke-width="1.4"/><path d="M34 99Q53 91 80 96L76 107Q55 114 35 106Z" fill="#121d25"/><path d="M39 101 71 101M43 105 65 105" stroke="${color}" stroke-width="1.5"/>`,
     wood:`<path d="M81 88Q65 77 49 85Q34 93 39 105Q47 117 73 109Q84 103 86 95Z" fill="${fill}" stroke="#94a3b8"/><path d="M44 101Q60 93 80 99L74 108Q53 113 44 101" fill="#202c36"/><path d="M51 103 72 103" stroke="${color}" stroke-width="2"/>`,
     iron:`<path d="M86 88 65 82 35 91 39 108 72 111 86 99Z" fill="${fill}" stroke="#dce9ed"/><path d="M42 95 76 90M42 99 75 94M43 103 74 98M45 107 73 102" stroke="#36444f" stroke-width="1.4"/>`,
     wedge:`<path d="M85 88 65 78 41 84 33 99 45 111 72 110 86 99Z" fill="${fill}" stroke="#dce9ed"/><path d="M41 91 73 86M40 96 76 91M40 101 76 96M45 106 75 101" stroke="#36444f" stroke-width="1.6"/>`,
     putter:`<path d="M79 88H40L31 99 37 111H89L96 99 89 88Z" fill="${fill}" stroke="#dce9ed"/><path d="M39 96H88L85 105H42Z" fill="#111b22"/><path d="M63 89V105" stroke="${color}" stroke-width="3"/>`
   };
   shape=shaft+head[kind];
 }else if(kind==='glove'){
  shape=`<path d="M68 114 60 91 47 74Q42 66 48 62Q53 58 65 72L62 32Q62 23 70 25L77 59 77 22Q78 15 85 18L92 56 96 25Q98 17 105 22L110 58 117 34Q122 27 128 33L127 72 145 62Q153 58 156 65Q159 73 143 89L130 113Z" fill="${fabric}" stroke="#d9e7e8" stroke-width="1.4"/><path d="M65 88Q100 72 132 83L126 105H74Z" fill="#14252d" opacity=".65"/><path d="M70 101H130L130 114H70Z" fill="#23313b"/><path d="M74 105H124" stroke="${color}" stroke-width="3"/><path d="M80 72Q104 60 122 69M82 79Q104 68 119 76" stroke="#f8fafc" opacity=".5" fill="none"/>`;
 }else if(kind==='shoes'){
  shape=`<g transform="translate(-8 -5)"><path d="M38 91Q50 72 66 68L84 43 101 47 113 74 155 86Q168 89 166 103Q111 118 42 108Z" fill="${fabric}" stroke="#b6c9ce"/><path d="M37 102Q106 111 170 95L169 109Q104 126 38 114Z" fill="#e0e9e7"/><path d="M71 66 108 62M66 72 113 68M67 78 120 74" stroke="#edf7f7" stroke-width="3"/><path d="M49 91 78 85 90 100" stroke="#253644" stroke-width="5" fill="none"/><path d="M60 115V120M89 118V122M127 115V119M153 110V114" stroke="${color}" stroke-width="5"/></g>`;
 }else if(kind==='hat'){
  shape=`<path d="M48 87Q45 43 80 33Q129 18 146 65L144 88Z" fill="${fabric}" stroke="#d2dadb"/><path d="M89 32Q70 54 76 84M114 32Q133 55 130 84" stroke="#e2ebea" opacity=".35" fill="none"/><path d="M44 86Q77 77 142 86Q174 90 165 101Q132 118 58 102Z" fill="#182b35" stroke="${color}" stroke-width="2"/><path d="M87 54 98 46 109 54 104 66H92Z" fill="${color}"/><path d="M56 91Q101 97 148 91" stroke="#f8fafc" opacity=".42" fill="none"/>`;
 }else if(kind==='shirt'){
  shape=`<path d="M68 34 83 24 100 37 117 24 132 34 159 47 146 73 130 64V116H70V64L54 73 41 47Z" fill="${fabric}" stroke="#d6e0e2"/><path d="M83 24 100 37 89 52 75 34M117 24 100 37 111 52 125 34" fill="#18333b" stroke="${color}"/><path d="M100 37V70" stroke="#f5f5f5" opacity=".55" stroke-width="2"/><circle cx="105" cy="48" r="2.5" fill="#e7eeee"/><circle cx="105" cy="59" r="2.5" fill="#e7eeee"/><path d="M72 105H128M72 110H128" stroke="${color}" opacity=".5"/><path d="M117 55 124 59 120 66 114 61Z" fill="#f7f8f8"/>`;
 }else if(kind==='bag'){
  shape=`<g transform="rotate(-7 100 70)"><path d="M74 44 67 18M93 40 95 10M115 45 130 17" stroke="#c5d0d5" stroke-width="5"/><path d="M61 17 77 17M91 10 108 10M123 17 138 22" stroke="${color}" stroke-width="9" stroke-linecap="round"/><path d="M65 41Q100 29 133 42L125 117Q99 126 74 117Z" fill="${fabric}" stroke="#c3d1d0"/><ellipse cx="99" cy="41" rx="34" ry="8" fill="#132932" stroke="${color}"/><path d="M89 58Q109 50 126 60L122 99Q107 111 89 104Z" fill="#1a2b34" stroke="${color}"/><path d="M71 53 77 111M129 48 124 115" stroke="#dfe8e2" opacity=".58"/><path d="M94 68H120M93 75H119" stroke="#9dadb0"/><path d="M63 53Q39 75 73 108" fill="none" stroke="${color}" stroke-width="5"/></g>`;
 }else if(kind==='balls'){
  const dots=Array.from({length:30},(_,i)=>{const a=i*2.39996,r=28*Math.sqrt((i+.5)/30);return `<circle cx="${100+Math.cos(a)*r}" cy="${67+Math.sin(a)*r}" r="2.2" fill="#9aa9ae" opacity=".36"/>`}).join('');
  shape=`<circle cx="62" cy="88" r="25" fill="#8caaad" stroke="#c9dadb"/><circle cx="141" cy="91" r="23" fill="#a4babb" stroke="#c9dadb"/><circle cx="100" cy="67" r="36" fill="#f2f7f7" stroke="#dfe8e8"/>${dots}<path d="M75 71Q100 78 125 71" stroke="${color}" stroke-width="4" fill="none"/><text x="100" y="64" text-anchor="middle" font-size="12" font-family="Arial" font-weight="bold" fill="#34515b">JD</text>`;
 }
 return `<svg viewBox="0 0 200 132" aria-hidden="true" focusable="false" class="gf-item-art">${common}${shape}</svg>`;
}
export function tourArt(kind='lakes'){
 const colors={lakes:['#6ebed2','#5a9f86','#175c4e','#629f45'],links:['#89b8cc','#799095','#316478','#8aa350'],desert:['#f3bd84','#ba8268','#d8b478','#4e8c4d'],champions:['#8cadd3','#4b6980','#254c4e','#5b9e47']};
 const [sky,mountain,water,grass]=colors[kind]||colors.lakes,id='gft'+(++seq);
 return `<svg viewBox="0 0 320 150" aria-hidden="true" focusable="false" class="gf-tour-art"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="#edf3cb"/></linearGradient></defs><path fill="url(#${id})" d="M0 0H320V150H0Z"/><circle cx="247" cy="35" r="22" fill="#fff2bd" opacity=".85"/><path d="M0 76 64 26 128 76 171 39 240 82 286 49 320 76V150H0Z" fill="${mountain}"/><path d="M0 91Q84 61 160 84T320 90V150H0Z" fill="${grass}"/><path d="M0 112Q46 90 99 100T195 94Q145 126 66 128L0 141Z" fill="${water}"/><path d="M109 150Q165 112 183 95Q194 87 225 87Q246 93 230 108L213 150Z" fill="#a3c66d"/><ellipse cx="220" cy="99" rx="29" ry="11" fill="#c9df94"/><path d="M220 96V59" stroke="#f7faf0" stroke-width="3"/><path d="M221 59 241 65 221 74Z" fill="#f7cb67"/><ellipse cx="212" cy="103" rx="4" ry="2" fill="#24413b"/><circle cx="150" cy="137" r="3" fill="#fff"/><path d="M26 94 36 61 46 94ZM54 96 65 52 77 96ZM284 93 294 57 305 93Z" fill="#254a3b" opacity=".9"/></svg>`;
}
