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
    <path d="M22 58q28-22 56 0 5 5 0 9-28 15-56 0-5-4 0-9Z" fill="#0b0e18"/>
    <path d="M38 53l8 6M52 51l8 6M66 53l6 5" stroke="#05030c" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M25 56q25-19 50 0" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <circle cx="66" cy="53" r="2" fill="#ff4d6d"/>`),

  meal: A(SH + `
    <path d="M60 42 76 16" stroke="#0b0e18" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M66 45 80 24" stroke="#0b0e18" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M22 46h56v6a28 16 0 0 1-56 0Z" fill="#0b0e18"/>
    <ellipse cx="50" cy="46" rx="28" ry="5" fill="#0b0e18"/>
    <path d="M22 46h56" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M38 38q3-5 0-10M47 37q-3-5 0-10" fill="none" stroke="#8ae9f7" stroke-width="1.8" stroke-linecap="round" opacity=".35"/>
    <circle cx="64" cy="56" r="2.2" fill="#ff4d6d"/>`),

  feast: A(SH + `
    <ellipse cx="50" cy="66" rx="31" ry="6" fill="#0b0e18"/>
    <path d="M31 62q-1-22 19-22t19 22Z" fill="#0b0e18"/>
    <path d="M63 45l11-11" stroke="#0b0e18" stroke-width="5" stroke-linecap="round"/>
    <circle cx="77" cy="31" r="3.6" fill="#0b0e18"/>
    <path d="M34 44q16-9 32 0" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M21 64.5h18" stroke="#8ae9f7" stroke-width="1.6" opacity=".45"/>
    <circle cx="50" cy="47" r="2.2" fill="#ff4d6d"/>`),

  iron: A(SH + `
    <path d="M26 68l4-10h16l4 10Z" fill="#0b0e18"/>
    <path d="M50 68l4-10h16l4 10Z" fill="#0b0e18"/>
    <path d="M38 58l4-10h16l4 10Z" fill="#0b0e18"/>
    <path d="M42 48h16M30 58h16M54 58h16" fill="none" stroke="#8ae9f7" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
    <circle cx="55" cy="53" r="1.8" fill="#ff4d6d"/>`),

  wheat: A(SH + `
    <path d="M50 36v46" stroke="#0b0e18" stroke-width="4.5" stroke-linecap="round"/>
    <ellipse cx="41" cy="38" rx="4.5" ry="9" transform="rotate(-28 41 38)" fill="#0b0e18"/>
    <ellipse cx="59" cy="38" rx="4.5" ry="9" transform="rotate(28 59 38)" fill="#0b0e18"/>
    <ellipse cx="41" cy="52" rx="4.5" ry="9" transform="rotate(-28 41 52)" fill="#0b0e18"/>
    <ellipse cx="59" cy="52" rx="4.5" ry="9" transform="rotate(28 59 52)" fill="#0b0e18"/>
    <ellipse cx="50" cy="26" rx="4.5" ry="9" fill="#0b0e18"/>
    <path d="M53 20q4 8 1.5 16M61 32q4 6 2.5 12" fill="none" stroke="#8ae9f7" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
    <circle cx="50" cy="18" r="2" fill="#ff4d6d"/>`),

  caseWar: A(SH + `
    <path d="M18 40h64v-6l-7-7H25l-7 7Z" fill="#0b0e18"/>
    <rect x="18" y="40" width="64" height="34" rx="3" fill="#0b0e18"/>
    <rect x="30" y="40" width="5" height="34" fill="#05030c" opacity=".8"/>
    <rect x="65" y="40" width="5" height="34" fill="#05030c" opacity=".8"/>
    <path d="M25 27h50" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M18 40h64" stroke="#8ae9f7" stroke-width="1.4" opacity=".4"/>
    <path d="M50 47l2.4 4.9 5.4.7-4 3.7 1 5.3-4.8-2.7-4.8 2.7 1-5.3-4-3.7 5.4-.7Z" fill="#ff4d6d"/>`),

  caseGold: A(SH + `
    <path d="M20 48v-5a30 15 0 0 1 60 0v5Z" fill="#0b0e18"/>
    <rect x="20" y="48" width="60" height="27" rx="2" fill="#0b0e18"/>
    <rect x="33" y="36" width="4" height="39" fill="#05030c" opacity=".8"/>
    <rect x="63" y="36" width="4" height="39" fill="#05030c" opacity=".8"/>
    <path d="M24 41a28 13 0 0 1 52 0" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <rect x="45" y="50" width="10" height="8" rx="2" fill="#ff4d6d"/>`),

  ammoLight: A(SH + `
    <path d="M42 22q8-14 16 0v8H42Z" fill="#0b0e18"/>
    <rect x="42" y="30" width="16" height="38" rx="2.5" fill="#0b0e18"/>
    <path d="M50 10q-8 10-8 20v34" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <circle cx="50" cy="11.5" r="2.3" fill="#ff4d6d"/>`),

  ammoMid: A(SH + `
    <path d="M40 26h20v36l-10 10H40Z" fill="#0b0e18"/>
    <rect x="44" y="19" width="12" height="7" rx="2" fill="#0b0e18"/>
    <rect x="45" y="34" width="4" height="10" rx="2" fill="#05030c"/>
    <rect x="45" y="49" width="4" height="10" rx="2" fill="#05030c"/>
    <path d="M40 26v36l4 4" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M44 19h12" stroke="#8ae9f7" stroke-width="1.5" opacity=".5"/>
    <circle cx="50" cy="16.5" r="2.2" fill="#ff4d6d"/>`),

  ammoHeavy: A(SH + `
    <path d="M30 40q3.5-8 7 0v5h-7Z" fill="#0b0e18"/>
    <rect x="30" y="45" width="7" height="25" rx="1.5" fill="#0b0e18"/>
    <path d="M40 40q3.5-8 7 0v5h-7Z" fill="#0b0e18"/>
    <rect x="40" y="45" width="7" height="25" rx="1.5" fill="#0b0e18"/>
    <path d="M50 40q3.5-8 7 0v5h-7Z" fill="#0b0e18"/>
    <rect x="50" y="45" width="7" height="25" rx="1.5" fill="#0b0e18"/>
    <path d="M60 40q3.5-8 7 0v5h-7Z" fill="#0b0e18"/>
    <rect x="60" y="45" width="7" height="25" rx="1.5" fill="#0b0e18"/>
    <path d="M70 40q3.5-8 7 0v5h-7Z" fill="#0b0e18"/>
    <rect x="70" y="45" width="7" height="25" rx="1.5" fill="#0b0e18"/>
    <rect x="37" y="53" width="3" height="7" fill="#0b0e18"/>
    <rect x="47" y="53" width="3" height="7" fill="#0b0e18"/>
    <rect x="57" y="53" width="3" height="7" fill="#0b0e18"/>
    <rect x="67" y="53" width="3" height="7" fill="#0b0e18"/>
    <path d="M33.5 33q-3.5 6-3.5 10v24" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <circle cx="53.5" cy="34" r="2.1" fill="#ff4d6d"/>`),


  swords: A(`<circle cx="50" cy="50" r="30" fill="url(#ag-glow)" opacity=".2"/>` + `
    <g transform="translate(50 50) rotate(45)">
      <path d="M-3.2 -34 3.2 -34 3.2 8 -3.2 8Z" fill="#0b0e18"/>
      <rect x="-11" y="8" width="22" height="5" rx="2.5" fill="#0b0e18"/>
      <rect x="-3.4" y="13" width="6.8" height="14" rx="3" fill="#0b0e18"/>
      <path d="M-3.2 -33V7" stroke="#8ae9f7" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>
      <circle cx="0" cy="29" r="3" fill="#ff4d6d"/>
    </g>
    <g transform="translate(50 50) rotate(-45)">
      <path d="M-3.2 -34 3.2 -34 3.2 8 -3.2 8Z" fill="#0b0e18"/>
      <rect x="-11" y="8" width="22" height="5" rx="2.5" fill="#0b0e18"/>
      <rect x="-3.4" y="13" width="6.8" height="14" rx="3" fill="#0b0e18"/>
      <path d="M-3.2 -33V7" stroke="#8ae9f7" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>
      <circle cx="0" cy="29" r="3" fill="#ff4d6d"/>
    </g>`),


  coMine: A(SH2 + `
    <path d="M10 80 28 42 50 28 74 44 90 80Z" fill="#0b0e18"/>
    <path d="M38 80V58h24v22Z" fill="#05030c"/>
    <path d="M29 41.5 50 28.5 73 43.5" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>
    <path d="M38 58h24" stroke="#8ae9f7" stroke-width="1.4" opacity=".4"/>
    <circle cx="50" cy="69" r="2.2" fill="#ff4d6d"/>`),

  coFarm: A(SH2 + `
    <rect x="16" y="46" width="44" height="34" rx="2" fill="#0b0e18"/>
    <path d="M14 46 24 30h24l12 16Z" fill="#0b0e18"/>
    <rect x="64" y="34" width="15" height="46" rx="3" fill="#0b0e18"/>
    <path d="M64 34q7.5-9 15 0Z" fill="#0b0e18"/>
    <rect x="32" y="58" width="12" height="22" fill="#05030c"/>
    <path d="M24 30h24M64.5 32.5q7-8 14 0" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M64 34v-0" stroke="#8ae9f7" stroke-width="1"/>
    <circle cx="71.5" cy="26.5" r="2" fill="#ff4d6d"/>`),

  coWorkshop: A(SH2 + `
    <path d="M14 80V44l14-12v12l14-12v12l14-12v12h18v36Z" fill="#0b0e18"/>
    <rect x="66" y="28" width="9" height="16" fill="#0b0e18"/>
    <rect x="26" y="58" width="14" height="22" fill="#05030c"/>
    <path d="M15 43 29 32M43 43l14-11" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M66 28h9" stroke="#8ae9f7" stroke-width="1.6" opacity=".5"/>
    <circle cx="70.5" cy="26" r="2" fill="#ff4d6d"/>`),

  coLab: A(SH2 + `
    <path d="M44 22h12v14l14 30a9 9 0 0 1-8 13H38a9 9 0 0 1-8-13l14-30Z" fill="#0b0e18"/>
    <path d="M44 22h12" fill="none" stroke="#8ae9f7" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M44.5 24v13l-13 28" fill="none" stroke="#8ae9f7" stroke-width="1.6" opacity=".45"/>
    <path d="M37 62h26" stroke="#8ae9f7" stroke-width="1.6" opacity=".45"/>
    <circle cx="50" cy="56" r="2.4" fill="#ff4d6d"/>`),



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
ART.ammo = { light: ART.ammoLight, mid: ART.ammoMid, heavy: ART.ammoHeavy };
ART.co = { mine: ART.coMine, farm: ART.coFarm, workshop: ART.coWorkshop, ammolab: ART.coLab };
ART.case = (id) => (id === 'gold' ? ART.caseGold : ART.caseWar);
window.ART = ART;
