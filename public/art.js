'use strict';
/* رعد — illustrated item art. Hand-drawn SVG, no third-party assets. */
const ART_DEFS = `<svg id="art-defs" width="0" height="0" aria-hidden="true" style="position:absolute;left:-9999px"><defs>
<linearGradient id="ag-steel" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#f4f8ff"/><stop offset=".42" stop-color="#c2cce2"/><stop offset=".58" stop-color="#8e99b6"/><stop offset="1" stop-color="#4b5371"/></linearGradient>
<linearGradient id="ag-steelD" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#9aa4bf"/><stop offset=".5" stop-color="#5c657f"/><stop offset="1" stop-color="#2a3044"/></linearGradient>
<linearGradient id="ag-gold" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#f2c352"/><stop offset=".75" stop-color="#c98d21"/><stop offset="1" stop-color="#7d5210"/></linearGradient>
<linearGradient id="ag-wood" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#d39a5f"/><stop offset=".5" stop-color="#a26a33"/><stop offset="1" stop-color="#4e3013"/></linearGradient>
<linearGradient id="ag-leather" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#b07a43"/><stop offset=".5" stop-color="#7a4d24"/><stop offset="1" stop-color="#3a2310"/></linearGradient>
<linearGradient id="ag-fabric" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#7b85a6"/><stop offset=".5" stop-color="#4a5271"/><stop offset="1" stop-color="#252a3c"/></linearGradient>
<linearGradient id="ag-olive" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#9aa77a"/><stop offset=".5" stop-color="#5d6a3f"/><stop offset="1" stop-color="#2f3722"/></linearGradient>
<linearGradient id="ag-cyan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6fdff"/><stop offset=".5" stop-color="#4cd8f2"/><stop offset="1" stop-color="#1470a0"/></linearGradient>
<linearGradient id="ag-purple" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#efe2ff"/><stop offset=".5" stop-color="#a678f5"/><stop offset="1" stop-color="#4b2a92"/></linearGradient>
<radialGradient id="ag-shadow"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="ag-blade" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#dbe6ff"/><stop offset=".55" stop-color="#9fb0d6"/><stop offset=".8" stop-color="#5c6a8f"/><stop offset="1" stop-color="#333c58"/></linearGradient>
<linearGradient id="ag-brass" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".35" stop-color="#f0c65a"/><stop offset=".7" stop-color="#b98422"/><stop offset="1" stop-color="#6b4510"/></linearGradient>
<linearGradient id="ag-camo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6d7a4e"/><stop offset=".5" stop-color="#4c5636"/><stop offset="1" stop-color="#333a26"/></linearGradient>
<filter id="ag-soft" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur stdDeviation="2.4"/></filter>
<filter id="ag-blur1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.1"/></filter>
<radialGradient id="ag-glow"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs></svg>`;
if (typeof document !== 'undefined' && !document.getElementById('art-defs')) {
  document.addEventListener('DOMContentLoaded', () => { document.body.insertAdjacentHTML('beforeend', ART_DEFS); });
}
const _st = 'stroke="#0d0a18" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"';
const A = (b) => `<svg class="art" viewBox="6 4 88 92" aria-hidden="true">${b}</svg>`;
const SH2 = '<ellipse cx="50" cy="89" rx="28" ry="6" fill="#000" opacity=".5" filter="url(#ag-soft)"/>';
const SH = '<ellipse cx="50" cy="90" rx="27" ry="5" fill="url(#ag-shadow)"/>';

const ART = {
  knife: A(SH2 + `
    <path d="M50 8 61 40 57 62 50 70 43 62 39 40Z" fill="#0b0e18"/>
    <rect x="33" y="68" width="34" height="8" rx="4" fill="#0b0e18"/>
    <rect x="43" y="76" width="14" height="18" rx="6" fill="#0b0e18"/>
    <path d="M50 9 40 39 43.5 61" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M34 68h32" stroke="#8ae9f7" stroke-width="1.4" opacity=".45"/>
    <circle cx="50" cy="93" r="2.6" fill="#ff4d6d"/>`),

  pistol: A(SH2 + `
    <path d="M17 33h57a8 8 0 0 1 8 8v11H17v6h60v5l-37 1-4 5H26l2-5h-9Z" fill="#0b0e18"/>
    <path d="M25 64h16l-4.5 22a5.5 5.5 0 0 1-5.5 4.5h-8.5a5.5 5.5 0 0 1-5.5-6Z" fill="#0b0e18"/>
    <path d="M50 63q11 0 11 9.5T51 81" fill="none" stroke="#0b0e18" stroke-width="4"/>
    <path d="M17 33h57a8 8 0 0 1 8 8" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M25 64h15" stroke="#8ae9f7" stroke-width="1.4" opacity=".45"/>
    <circle cx="77" cy="37" r="2.2" fill="#ff4d6d"/>`),

  rifle: A(SH2 + `
    <path d="M20 38h45v14H20Z" fill="#0b0e18"/>
    <path d="M55 40h33v6H55Z" fill="#0b0e18"/>
    <path d="M20 40 10 45v9l10 1Z" fill="#0b0e18"/>
    <path d="M38 52h10l-3 14h-9Z" fill="#0b0e18"/>
    <path d="M26 52h8l-2.5 12h-7Z" fill="#0b0e18"/>
    <rect x="30" y="32" width="16" height="6" rx="2" fill="#0b0e18"/>
    <rect x="82" y="36" width="3" height="4" fill="#0b0e18"/>
    <path d="M20 38h45M55 40h33" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M30 32h16" stroke="#8ae9f7" stroke-width="1.4" opacity=".5"/>
    <circle cx="44" cy="35" r="2.2" fill="#ff4d6d"/>`),

  sniper: A(SH2 + `
    <path d="M16 40h42v13H16Z" fill="#0b0e18"/>
    <path d="M58 42h32v4H58Z" fill="#0b0e18"/>
    <rect x="86" y="39" width="5" height="9" rx="1.5" fill="#0b0e18"/>
    <path d="M16 42 8 47v8l8 2Z" fill="#0b0e18"/>
    <rect x="28" y="30" width="22" height="7" rx="3" fill="#0b0e18"/>
    <rect x="33" y="53" width="8" height="9" fill="#0b0e18"/>
    <path d="M62 53l-4 13M67 53l4 13" stroke="#0b0e18" stroke-width="3" stroke-linecap="round"/>
    <path d="M16 40h42M58 42h32" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M28 30h22" stroke="#8ae9f7" stroke-width="1.4" opacity=".5"/>
    <circle cx="50" cy="33.5" r="2.4" fill="#ff4d6d"/>`),

  tank: A(SH2 + `
    <rect x="14" y="58" width="72" height="16" rx="8" fill="#0b0e18"/>
    <path d="M18 50h64l7 8H11Z" fill="#0b0e18"/>
    <path d="M38 34h24l8 10v6H30v-10Z" fill="#0b0e18"/>
    <rect x="62" y="40" width="26" height="5" fill="#0b0e18"/>
    <rect x="84" y="38.5" width="5" height="8" rx="1.5" fill="#0b0e18"/>
    <path d="M38 34h24M62 40h26" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M18 50h60" stroke="#8ae9f7" stroke-width="1.4" opacity=".4"/>
    <circle cx="45" cy="40" r="2.2" fill="#ff4d6d"/>`),

  jet: A(SH2 + `
    <path d="M14 52 34 44h30l24 8-24 5H34Z" fill="#0b0e18"/>
    <path d="M40 53 27 66h21l6-11Z" fill="#0b0e18"/>
    <path d="M26 46 19 34h9l7 12Z" fill="#0b0e18"/>
    <path d="M58 44q8 0 13 6H56Z" fill="#0b0e18"/>
    <path d="M15 52 34 44.5h29" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M27 65.5h20" stroke="#8ae9f7" stroke-width="1.4" opacity=".4"/>
    <circle cx="63" cy="47" r="2.2" fill="#ff4d6d"/>`),

  clothes: A(SH2 + `
    <path d="M34 30 26 36 20 50l10 4 2-6v30h36V48l2 6 10-4-6-14-8-6q-16 8-32 0Z" fill="#0b0e18"/>
    <path d="M27 35.5 34 30M66 30l7 5.5" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M36 31q14 7 28 0" fill="none" stroke="#8ae9f7" stroke-width="1.4" opacity=".45"/>
    <circle cx="50" cy="50" r="2.2" fill="#ff4d6d"/>`),

  leather: A(SH2 + `
    <path d="M40 28 32 33 24 39 20 53l10 4 2-6v27h36V51l2 6 10-4-4-14-8-6-8-5-10 12Z" fill="#0b0e18"/>
    <path d="M40 28l10 12 10-12 5 3.5L50 47 35 31.5Z" fill="#0b0e18"/>
    <path d="M25 38.5 32 33M68 33l7 5.5" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M40.5 28.5 50 40 59.5 28.5" fill="none" stroke="#8ae9f7" stroke-width="1.4" opacity=".45"/>
    <circle cx="50" cy="54" r="2" fill="#ff4d6d"/>`),

  vest: A(SH2 + `
    <path d="M36 30h8v8h12v-8h8l8 12v36H28V42Z" fill="#0b0e18"/>
    <path d="M36 30h8M56 30h8" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M29 41.5 36 30.5M64 30.5l7 11" fill="none" stroke="#8ae9f7" stroke-width="1.4" opacity=".45"/>
    <rect x="45" y="52" width="10" height="4.5" rx="2" fill="#ff4d6d"/>`),

  field: A(SH2 + `
    <path d="M34 32h8v6h16v-6h8l10 12v34H24V44Z" fill="#0b0e18"/>
    <circle cx="27" cy="45" r="7" fill="#0b0e18"/>
    <circle cx="73" cy="45" r="7" fill="#0b0e18"/>
    <rect x="24" y="66" width="52" height="7" fill="#0b0e18"/>
    <path d="M34 32h8M58 32h8" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M21.5 42a7 7 0 0 1 10-3.5M68.5 38.5a7 7 0 0 1 10 3.5" fill="none" stroke="#8ae9f7" stroke-width="1.4" opacity=".5"/>
    <circle cx="73" cy="45" r="2.2" fill="#ff4d6d"/>`),

  adv: A(SH2 + `
    <path d="M38 27a12 12 0 0 1 24 0v6H38Z" fill="#0b0e18"/>
    <circle cx="29" cy="47" r="10" fill="#0b0e18"/>
    <circle cx="71" cy="47" r="10" fill="#0b0e18"/>
    <path d="M36 42h28l6 10v26H30V52Z" fill="#0b0e18"/>
    <path d="M39.5 25.5a10.5 10.5 0 0 1 21 0" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M20.5 44a10 10 0 0 1 14-5M65.5 39a10 10 0 0 1 14 5" fill="none" stroke="#8ae9f7" stroke-width="1.4" opacity=".5"/>
    <rect x="41" y="28.5" width="18" height="3.5" rx="1.7" fill="#ff4d6d"/>`),

  legend: A(SH2 + `
    <path d="M40 24 43 13l4 8 3-10 3 10 4-8 3 11a12 12 0 0 1 2 8v4H38v-4a12 12 0 0 1 2-8Z" fill="#0b0e18"/>
    <path d="M28 42q-15 4-13 19 11-2 19-9Z" fill="#0b0e18"/>
    <path d="M72 42q15 4 13 19-11-2-19-9Z" fill="#0b0e18"/>
    <path d="M36 40h28l6 12v26H30V52Z" fill="#0b0e18"/>
    <path d="M33 54 27 86h9l6-30Z" fill="#0b0e18"/>
    <path d="M67 54l6 32h-9l-6-30Z" fill="#0b0e18"/>
    <path d="M40.5 23 43 13.5M57 13.5 59.5 23" fill="none" stroke="#8ae9f7" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
    <path d="M16.5 58q8-2 15-7M68.5 51q7 5 15 7" fill="none" stroke="#8ae9f7" stroke-width="1.4" opacity=".5"/>
    <circle cx="50" cy="17" r="2.4" fill="#ff4d6d"/>`),

  bread: A(SH + `
    <ellipse cx="50" cy="58" rx="31" ry="20" fill="url(#ag-wood)" ${_st}/>
    <ellipse cx="50" cy="53" rx="27" ry="16" fill="url(#ag-gold)" opacity=".55"/>
    <path d="M32 50q6-6 12-1M46 47q6-6 12-1M58 50q6-6 12-1" stroke="#7d5210" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="46" rx="12" ry="5" fill="#fff" opacity=".22"/>`),

  meal: A(SH + `
    <path d="M20 54h60a30 30 0 0 1-60 0Z" fill="url(#ag-steel)" ${_st}/>
    <ellipse cx="50" cy="54" rx="27" ry="8" fill="url(#ag-wood)" ${_st}/>
    <path d="M50 44q4-8 10-9" stroke="#fff" stroke-width="2.4" opacity=".35" fill="none" stroke-linecap="round"/>
    <path d="M38 40q4-9 11-10" stroke="#fff" stroke-width="2.4" opacity=".25" fill="none" stroke-linecap="round"/>
    <path d="M78 30v34" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M74 26h8" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>`),

  feast: A(SH + `
    <ellipse cx="50" cy="72" rx="34" ry="11" fill="url(#ag-gold)" ${_st}/>
    <ellipse cx="50" cy="70" rx="26" ry="7" fill="#2a1a3c"/>
    <path d="M34 66q2-16 14-18t16 10q2 8-6 10-14 2-24-2Z" fill="url(#ag-wood)" ${_st}/>
    <path d="M62 46q8-2 12 4" stroke="#0d0a18" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="64" r="4" fill="url(#ag-olive)" ${_st}/>
    <circle cx="46" cy="68" r="3" fill="url(#ag-olive)" ${_st}/>`),

  iron: A(SH + `
    <path d="M26 62l14-16 14 8-6 18H28Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M44 48l16-10 14 12-6 16-18-2Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M34 78l16-6 16 6-4 8H38Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M50 44l4 6-4 6" stroke="#fff" stroke-width="1.6" opacity=".4" fill="none"/>
    <path d="M74 30l1.5 5 5 1.5-5 1.5L74 43l-1.5-5-5-1.5 5-1.5Z" fill="#fff" opacity=".7"/>`),

  wheat: A(SH + `
    <path d="M50 88V40" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>
    <path d="M50 44q-8-6-8-14 9 1 10 10M50 44q8-6 8-14-9 1-10 10M50 58q-8-6-8-14 9 1 10 10M50 58q8-6 8-14-9 1-10 10M50 72q-8-6-8-14 9 1 10 10M50 72q8-6 8-14-9 1-10 10" fill="url(#ag-gold)" stroke="#7d5210" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M44 88h12" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>`),

  caseWar: A(SH + `
    <rect x="16" y="32" width="68" height="50" rx="5" fill="url(#ag-olive)" ${_st}/>
    <rect x="16" y="44" width="68" height="7" fill="#0d0a18" opacity=".35"/>
    <rect x="16" y="66" width="68" height="7" fill="#0d0a18" opacity=".35"/>
    <path d="M50 52l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z" fill="url(#ag-gold)" stroke="#0d0a18" stroke-width="1.8"/>
    <rect x="42" y="26" width="16" height="10" rx="3" fill="url(#ag-steelD)" ${_st}/>
    <rect x="26" y="70" width="10" height="7" rx="2" fill="#0d0a18" opacity=".45"/>`),

  caseGold: A(`
    <circle cx="50" cy="54" r="34" fill="url(#ag-glow)" opacity=".4"/>` + SH + `
    <path d="M20 46q0-14 14-14h32q14 0 14 14Z" fill="url(#ag-gold)" ${_st}/>
    <rect x="18" y="46" width="64" height="32" rx="4" fill="url(#ag-gold)" ${_st}/>
    <rect x="18" y="54" width="64" height="6" fill="#7d5210" opacity=".55"/>
    <rect x="43" y="52" width="14" height="14" rx="3" fill="url(#ag-steelD)" ${_st}/>
    <circle cx="50" cy="59" r="2.6" fill="url(#ag-cyan)"/>
    <path d="M30 40h40" stroke="#fff" stroke-width="2" opacity=".35"/>`),

  ammo: A(SH + `
    <g>
      <path d="M24 26q6-12 12 0v8H24Z" fill="url(#ag-gold)" ${_st}/>
      <rect x="24" y="32" width="12" height="30" rx="2" fill="url(#ag-steel)" ${_st}/>
      <path d="M24 40h12M24 54h12" stroke="#0d0a18" stroke-width="1.4" opacity=".5"/>
      <path d="M44 22q6-12 12 0v8H44Z" fill="url(#ag-gold)" ${_st}/>
      <rect x="44" y="28" width="12" height="34" rx="2" fill="url(#ag-steel)" ${_st}/>
      <path d="M44 37h12M44 53h12" stroke="#0d0a18" stroke-width="1.4" opacity=".5"/>
      <path d="M64 26q6-12 12 0v8H64Z" fill="url(#ag-gold)" ${_st}/>
      <rect x="64" y="32" width="12" height="30" rx="2" fill="url(#ag-steel)" ${_st}/>
      <path d="M64 40h12M64 54h12" stroke="#0d0a18" stroke-width="1.4" opacity=".5"/>
    </g>`),

  swords: A(`<circle cx="50" cy="50" r="30" fill="url(#ag-glow)" opacity=".2"/>` + `
    <g transform="translate(50 50) rotate(45)">
      <path d="M-3.2 -34 3.2 -34 3.2 8 -3.2 8Z" fill="url(#ag-blade)" stroke="#0d0a18" stroke-width="1.6"/>
      <path d="M-1.2 -32 0 -32 0 6 -1.2 6Z" fill="#fff" opacity=".45"/>
      <rect x="-11" y="8" width="22" height="5" rx="2.5" fill="url(#ag-gold)" stroke="#0d0a18" stroke-width="1.4"/>
      <rect x="-3.4" y="13" width="6.8" height="14" rx="3" fill="url(#ag-leather)" stroke="#0d0a18" stroke-width="1.4"/>
      <circle cx="0" cy="29" r="3" fill="url(#ag-gold)" stroke="#0d0a18" stroke-width="1.2"/>
    </g>
    <g transform="translate(50 50) rotate(-45)">
      <path d="M-3.2 -34 3.2 -34 3.2 8 -3.2 8Z" fill="url(#ag-blade)" stroke="#0d0a18" stroke-width="1.6"/>
      <path d="M-1.2 -32 0 -32 0 6 -1.2 6Z" fill="#fff" opacity=".45"/>
      <rect x="-11" y="8" width="22" height="5" rx="2.5" fill="url(#ag-gold)" stroke="#0d0a18" stroke-width="1.4"/>
      <rect x="-3.4" y="13" width="6.8" height="14" rx="3" fill="url(#ag-leather)" stroke="#0d0a18" stroke-width="1.4"/>
      <circle cx="0" cy="29" r="3" fill="url(#ag-gold)" stroke="#0d0a18" stroke-width="1.2"/>
    </g>`),

  coMine: A(SH2 + `
    <path d="M10 80 28 42 50 28 74 44 90 80Z" fill="url(#ag-camo)" ${_st}/>
    <path d="M28 42 50 28 60 34 40 46Z" fill="#fff" opacity=".08"/>
    <path d="M38 80V58h24v22Z" fill="#0b0818" ${_st}/>
    <path d="M35 58 50 46 65 58" fill="none" stroke="url(#ag-wood)" stroke-width="4" stroke-linecap="round"/>
    <path d="M43 80V66h14v14" fill="#05030c"/>
    <path d="M42 82h16" stroke="#8e99b6" stroke-width="2" stroke-linecap="round"/>
    <path d="M20 74 34 52" stroke="#a26a33" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M27 48q9-6 16-1" stroke="url(#ag-steel)" stroke-width="3.6" fill="none" stroke-linecap="round"/>`),

  coFarm: A(SH2 + `
    <rect x="16" y="44" width="40" height="36" rx="2" fill="url(#ag-wood)" ${_st}/>
    <path d="M12 44 36 22 60 44Z" fill="#a8402c" ${_st}/>
    <path d="M16 42 36 24 56 42" stroke="#fff" stroke-opacity=".18" stroke-width="2" fill="none"/>
    <rect x="30" y="56" width="14" height="24" fill="#0d0a18" opacity=".75"/>
    <rect x="62" y="30" width="17" height="50" rx="4" fill="url(#ag-steel)" ${_st}/>
    <path d="M62 30q8.5-11 17 0Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M64 44h13M64 58h13M64 72h13" stroke="#0d0a18" stroke-opacity=".25" stroke-width="1.6"/>
    <path d="M18 84h64" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>
    <path d="M22 84q2-8 6-10M34 84q2-8 6-10M46 84q2-8 6-10" stroke="url(#ag-gold)" stroke-width="2.4" fill="none" stroke-linecap="round"/>`),

  coWorkshop: A(SH2 + `
    <rect x="14" y="42" width="54" height="38" rx="2" fill="url(#ag-wood)" ${_st}/>
    <path d="M10 42 41 20 72 42Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M14 40 41 22 68 40" stroke="#fff" stroke-opacity=".16" stroke-width="2" fill="none"/>
    <rect x="28" y="56" width="18" height="24" fill="#0d0a18" opacity=".72"/>
    <rect x="52" y="54" width="12" height="9" rx="1.5" fill="#0d0a18" opacity=".5"/>
    <rect x="70" y="60" width="18" height="20" rx="2" fill="url(#ag-olive)" ${_st}/>
    <path d="M70 66h18M70 74h18" stroke="#0d0a18" stroke-opacity=".35" stroke-width="1.6"/>
    <rect x="74" y="52" width="10" height="8" rx="1.5" fill="url(#ag-olive)" ${_st}/>`),

  coLab: A(SH2 + `
    <rect x="12" y="42" width="58" height="38" rx="2" fill="url(#ag-steelD)" ${_st}/>
    <rect x="20" y="18" width="10" height="24" rx="2" fill="url(#ag-steel)" ${_st}/>
    <rect x="38" y="12" width="10" height="30" rx="2" fill="url(#ag-steel)" ${_st}/>
    <rect x="20" y="18" width="4" height="24" fill="#fff" opacity=".2"/>
    <circle cx="25" cy="10" r="5" fill="#fff" opacity=".1" filter="url(#ag-blur1)"/>
    <circle cx="43" cy="4" r="6" fill="#fff" opacity=".08" filter="url(#ag-blur1)"/>
    <rect x="18" y="52" width="12" height="10" rx="1.5" fill="url(#ag-cyan)" opacity=".55" stroke="#0d0a18" stroke-width="1.4"/>
    <rect x="36" y="52" width="12" height="10" rx="1.5" fill="url(#ag-cyan)" opacity=".55" stroke="#0d0a18" stroke-width="1.4"/>
    <rect x="54" y="52" width="10" height="10" rx="1.5" fill="url(#ag-cyan)" opacity=".4" stroke="#0d0a18" stroke-width="1.4"/>
    <circle cx="79" cy="62" r="13" fill="url(#ag-steel)" ${_st}/>
    <path d="M79 50v24M68 62h22" stroke="#0d0a18" stroke-opacity=".22" stroke-width="1.6"/>
    <path d="M70 62h-6" stroke="#0d0a18" stroke-width="3" stroke-linecap="round"/>`),

  coin: A(`
    <circle cx="50" cy="50" r="30" fill="url(#ag-gold)" ${_st}/>
    <circle cx="50" cy="50" r="21" fill="none" stroke="#7d5210" stroke-width="2" opacity=".6"/>
    <path d="M50 34v32M42 42h12a7 7 0 0 1 0 14H42" fill="none" stroke="#7d5210" stroke-width="3" stroke-linecap="round"/>`),

  warbanner: `<svg class="art scene" viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="wb-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#120a1c"/><stop offset=".52" stop-color="#33122a"/><stop offset=".8" stop-color="#7a2a1e"/><stop offset="1" stop-color="#c95a1e"/>
      </linearGradient>
      <radialGradient id="wb-blast"><stop offset="0" stop-color="#ffd97a"/><stop offset=".42" stop-color="#ff8a3c" stop-opacity=".85"/><stop offset="1" stop-color="#ff5a2a" stop-opacity="0"/></radialGradient>
      <linearGradient id="wb-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c0f14"/><stop offset="1" stop-color="#0a0509"/></linearGradient>
      <filter id="wb-smokeblur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <rect width="400" height="120" fill="url(#wb-sky)"/>
    <circle cx="285" cy="88" r="52" fill="url(#wb-blast)" opacity=".95"/>
    <circle cx="105" cy="96" r="30" fill="url(#wb-blast)" opacity=".45"/>
    <g fill="#4a3247" opacity=".34" filter="url(#wb-smokeblur)">
      <ellipse cx="285" cy="50" rx="38" ry="16"/><ellipse cx="262" cy="34" rx="24" ry="11"/><ellipse cx="105" cy="68" rx="24" ry="10"/><ellipse cx="352" cy="44" rx="27" ry="11"/>
    </g>
    <g fill="#0b0610">
      <path d="M0 120V78h26v-12l8-6 6 8h14v52Z"/>
      <path d="M52 120V70h18l4-10 6 10h12v50Z"/>
      <path d="M330 120V64h20v-8l10-6 8 10h16v60Z"/>
      <path d="M384 120V80h16v40Z"/>
    </g>
    <rect y="103" width="400" height="17" fill="url(#wb-ground)"/>
    <g fill="#070409">
      <rect x="92" y="88" width="58" height="17" rx="8.5"/>
      <path d="M102 90l7-12h24l7 12Z"/>
      <rect x="148" y="80" width="28" height="4.5" rx="2.2"/>
      <circle cx="104" cy="97" r="3.8" fill="#150c18"/><circle cx="119" cy="97" r="3.8" fill="#150c18"/><circle cx="134" cy="97" r="3.8" fill="#150c18"/>
    </g>
    <g fill="#ffb35c">
      <circle cx="250" cy="70" r="1.6"/><circle cx="310" cy="58" r="1.2"/><circle cx="150" cy="80" r="1.3"/><circle cx="96" cy="72" r="1.1"/><circle cx="352" cy="86" r="1.4"/><circle cx="60" cy="90" r="1.2"/><circle cx="205" cy="64" r="1"/>
    </g>
    <rect width="400" height="120" fill="#0a0512" opacity=".18"/>
  </svg>`
};
ART.weapon = [ART.knife, ART.pistol, ART.rifle, ART.sniper, ART.tank, ART.jet];
ART.armor = [ART.clothes, ART.leather, ART.vest, ART.field, ART.adv, ART.legend];
ART.food = { bread: ART.bread, meal: ART.meal, feast: ART.feast };
ART.co = { mine: ART.coMine, farm: ART.coFarm, workshop: ART.coWorkshop, ammolab: ART.coLab };
ART.case = (id) => (id === 'gold' ? ART.caseGold : ART.caseWar);
window.ART = ART;
