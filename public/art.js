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
    <path d="M50 5 65 39 60 63 50 72 40 63 35 39Z" fill="url(#ag-blade)" ${_st}/>
    <path d="M50 5 57 39 53 61 50 68 45 61 41 39Z" fill="#fff" opacity=".16"/>
    <path d="M50 5 43 39 47 61 50 68Z" fill="#0d0a18" opacity=".14"/>
    <path d="M50 8 62 38" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M50 14v46" stroke="#0d0a18" stroke-opacity=".26" stroke-width="1.4"/>
    <rect x="29" y="69" width="42" height="9" rx="4.5" fill="url(#ag-gold)" ${_st}/>
    <rect x="31" y="70.5" width="38" height="3" rx="1.5" fill="#fff" opacity=".3"/>
    <rect x="44" y="77" width="12" height="21" rx="6" fill="url(#ag-leather)" ${_st}/>
    <path d="M45 82h10M45 87h10M45 92h10" stroke="#0d0a18" stroke-opacity=".45" stroke-width="1.4"/>
    <circle cx="50" cy="97" r="3" fill="url(#ag-gold)" stroke="#0d0a18" stroke-width="1.4"/>`),

  pistol: A(SH2 + `
    <path d="M14 33h57a9 9 0 0 1 9 9v13H14Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M17 35h54" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
    <path d="M19 39v12M23 39v12M27 39v12" stroke="#0d0a18" stroke-opacity=".32" stroke-width="1.6"/>
    <path d="M66 39v12M70 39v12M74 39v12" stroke="#0d0a18" stroke-opacity=".32" stroke-width="1.6"/>
    <rect x="52" y="38" width="13" height="6" rx="1.5" fill="#0d0a18" opacity=".4"/>
    <rect x="20" y="28.5" width="7" height="5" rx="1.5" fill="url(#ag-steelD)" stroke="#0d0a18" stroke-width="1.5"/>
    <rect x="71" y="28.5" width="5" height="5" rx="1.5" fill="url(#ag-steelD)" stroke="#0d0a18" stroke-width="1.5"/>
    <path d="M14 46h66v9H14Z" fill="#0d0a18" opacity=".16"/>
    <path d="M14 55h66v6H38l3 5H30Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M50 61q13 0 13 11.5T51 80" fill="none" stroke="#0d0a18" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M55 61v9" stroke="#0d0a18" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24 61h17l-4 24a5 5 0 0 1-5 4.2H21a5 5 0 0 1-5-5.4Z" fill="url(#ag-leather)" ${_st}/>
    <path d="M23 66h13M22.6 72h13M22.2 78h13" stroke="#0d0a18" stroke-opacity=".4" stroke-width="1.4"/>
    <circle cx="27" cy="64" r="1.4" fill="#0d0a18" opacity=".5"/>
    <rect x="76" y="40" width="4" height="8" rx="1" fill="#0d0a18" opacity=".45"/>`),

  rifle: A(SH2 + `
    <path d="M4 44l24-4v15L4 60Z" fill="url(#ag-wood)" ${_st}/>
    <path d="M8 47l18-2M8 52l18-2M8 57l18-2" stroke="#3a2410" stroke-opacity=".45" stroke-width="1.2"/>
    <path d="M28 40h31v18H28Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M30 42h27" stroke="#fff" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M32 46h24M32 50h24" stroke="#0d0a18" stroke-opacity=".22" stroke-width="1.2"/>
    <path d="M59 45h30v7H59Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M59 35h23v5H59Z" fill="url(#ag-steelD)" ${_st}/>
    <rect x="80" y="40" width="9" height="5" rx="1.5" fill="url(#ag-steelD)" ${_st}/>
    <path d="M35 58q3 14 0 22h12q3-12 1-22Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M39 62q2 8 1 14" stroke="#fff" stroke-opacity=".2" stroke-width="1.6"/>
    <path d="M63 58l9 17h-9Z" fill="url(#ag-wood)" ${_st}/>
    <path d="M86 33v12" stroke="#0d0a18" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="60" cy="58" r="3" fill="url(#ag-steelD)" stroke="#0d0a18" stroke-width="1.4"/>`),

  sniper: A(SH2 + `
    <path d="M3 48l24-6v19L3 64Z" fill="url(#ag-wood)" ${_st}/>
    <path d="M7 51l17-4M7 57l17-4" stroke="#3a2410" stroke-opacity=".45" stroke-width="1.2"/>
    <path d="M26 42h28v21H26Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M28 44h24" stroke="#fff" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M54 47h41v7H54Z" fill="url(#ag-steelD)" ${_st}/>
    <rect x="86" y="43" width="9" height="13" rx="3" fill="url(#ag-steelD)" ${_st}/>
    <rect x="89" y="46" width="3" height="7" rx="1" fill="#0d0a18" opacity=".5"/>
    <rect x="33" y="24" width="39" height="13" rx="6.5" fill="url(#ag-steelD)" ${_st}/>
    <ellipse cx="37" cy="30.5" rx="4.6" ry="5.2" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.6"/>
    <ellipse cx="35.5" cy="28.5" rx="1.6" ry="2" fill="#fff" opacity=".75"/>
    <path d="M45 25h20" stroke="#fff" stroke-opacity=".22" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="48" y="37" width="5" height="7" fill="#0d0a18" opacity=".65"/>
    <path d="M60 42l4 6" stroke="#0d0a18" stroke-width="3" stroke-linecap="round"/>
    <circle cx="65" cy="50" r="3" fill="url(#ag-steel)" stroke="#0d0a18" stroke-width="1.4"/>
    <path d="M74 55l-12 27M74 55l14 25" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M62 82h-5M88 80h5" stroke="#0d0a18" stroke-width="2.4" stroke-linecap="round"/>`),

  tank: A(SH2 + `
    <rect x="8" y="63" width="80" height="21" rx="10.5" fill="url(#ag-steelD)" ${_st}/>
    <path d="M12 70h72M12 77h72" stroke="#0d0a18" stroke-opacity=".28" stroke-width="1.4"/>
    <circle cx="23" cy="73.5" r="5.5" fill="url(#ag-steel)" stroke="#0d0a18" stroke-width="1.8"/>
    <circle cx="39" cy="73.5" r="5.5" fill="url(#ag-steel)" stroke="#0d0a18" stroke-width="1.8"/>
    <circle cx="55" cy="73.5" r="5.5" fill="url(#ag-steel)" stroke="#0d0a18" stroke-width="1.8"/>
    <circle cx="71" cy="73.5" r="5.5" fill="url(#ag-steel)" stroke="#0d0a18" stroke-width="1.8"/>
    <path d="M16 63l10-17h42l12 17Z" fill="url(#ag-camo)" ${_st}/>
    <path d="M24 62l8-13h10l-4 13Z" fill="#fff" opacity=".07"/>
    <path d="M48 49h10l6 14H46Z" fill="#000" opacity=".12"/>
    <path d="M30 46q20-12 38-2l-2 8H32Z" fill="url(#ag-camo)" ${_st}/>
    <path d="M33 45q17-8 32-2" stroke="#fff" stroke-opacity=".28" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="64" y="40" width="31" height="6" rx="3" fill="url(#ag-steelD)" ${_st}/>
    <rect x="89" y="37" width="7" height="12" rx="2.5" fill="url(#ag-steelD)" ${_st}/>
    <rect x="41" y="39" width="13" height="5" rx="2" fill="#0d0a18" opacity=".45"/>
    <path d="M55 38v-9" stroke="#0d0a18" stroke-width="1.8" stroke-linecap="round"/>`),

  jet: A(SH2 + `
    <path d="M50 4 57 28 64 64 58 83H42L36 64 43 28Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M50 8 54 28 54 64 50 80Z" fill="#fff" opacity=".16"/>
    <path d="M45 34 5 64l2 10 38-12Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M55 34 95 64l-2 10-38-12Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M10 66l30-10" stroke="#fff" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M90 66 60 56" stroke="#fff" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M44 71 31 86l18-6M56 71l13 15-18-6" fill="url(#ag-steelD)" ${_st}/>
    <ellipse cx="50" cy="28" rx="5" ry="8.5" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.8"/>
    <ellipse cx="48.5" cy="25" rx="1.8" ry="3" fill="#fff" opacity=".7"/>
    <circle cx="50" cy="82" r="6" fill="url(#ag-cyan)" opacity=".8" filter="url(#ag-blur1)"/>
    <circle cx="50" cy="82" r="3" fill="#fff" opacity=".8"/>`),

  clothes: A(SH2 + `
    <path d="M37 22l8-4h10l8 4 13 10-8 12-6-5v41H38V39l-6 5-8-12Z" fill="url(#ag-fabric)" ${_st}/>
    <path d="M44 19l6 9 6-9" fill="#0d0a18" opacity=".4"/>
    <path d="M38 42v38M62 42v38" stroke="#0d0a18" stroke-opacity=".22" stroke-width="1.4"/>
    <path d="M50 30v50" stroke="#0d0a18" stroke-opacity=".3" stroke-width="1.4"/>
    <circle cx="50" cy="42" r="1.8" fill="#0d0a18" opacity=".5"/><circle cx="50" cy="52" r="1.8" fill="#0d0a18" opacity=".5"/>
    <circle cx="50" cy="62" r="1.8" fill="#0d0a18" opacity=".5"/>
    <path d="M40 34l-6 4M60 34l6 4" stroke="#fff" stroke-opacity=".22" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M42 76h16" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>`),

  leather: A(SH2 + `
    <path d="M37 22l8-4h10l8 4 14 10-8 13-7-6v41H38V39l-7 6-8-13Z" fill="url(#ag-leather)" ${_st}/>
    <path d="M44 19l6 10 6-10" fill="#0d0a18" opacity=".45"/>
    <path d="M38 44v36M62 44v36" stroke="#0d0a18" stroke-opacity=".3" stroke-width="1.6"/>
    <path d="M50 31v52" stroke="#f2c352" stroke-width="2" stroke-dasharray="3 3" opacity=".8"/>
    <path d="M40 36l-6 5M60 36l6 5" stroke="#fff" stroke-opacity=".2" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="43" y="70" width="14" height="10" rx="2" fill="url(#ag-leather)" ${_st}/>
    <path d="M45 73h10" stroke="#0d0a18" stroke-opacity=".4" stroke-width="1.4"/>
    <path d="M40 52h6M54 52h6M40 62h6M54 62h6" stroke="#0d0a18" stroke-opacity=".22" stroke-width="1.4"/>`),

  vest: A(SH2 + `
    <path d="M37 20h26l5 8 11 7-7 12-9-5v40H37V42l-9 5-7-12 11-7Z" fill="url(#ag-olive)" ${_st}/>
    <path d="M40 20l10 9 10-9" fill="#0d0a18" opacity=".3"/>
    <path d="M40 34v44M60 34v44" stroke="#0d0a18" stroke-opacity=".25" stroke-width="1.6"/>
    <rect x="40" y="49" width="20" height="16" rx="3" fill="url(#ag-olive)" ${_st}/>
    <rect x="42" y="69" width="7" height="9" rx="1.6" fill="url(#ag-olive)" ${_st}/>
    <rect x="51" y="69" width="7" height="9" rx="1.6" fill="url(#ag-olive)" ${_st}/>
    <path d="M43 53h14M43 57h14" stroke="#0d0a18" stroke-opacity=".3" stroke-width="1.4"/>
    <path d="M38 30h24" stroke="#fff" stroke-opacity=".18" stroke-width="1.8"/>
    <rect x="36" y="62" width="4" height="7" rx="1.4" fill="#0d0a18" opacity=".35"/>
    <rect x="60" y="62" width="4" height="7" rx="1.4" fill="#0d0a18" opacity=".35"/>`),

  field: A(SH2 + `
    <path d="M26 26l-13 8 8 11 11-7Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M74 26l13 8-8 11-11-7Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M50 11l26 9v31c0 15-11 24-26 29-15-5-26-14-26-29V20Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M50 19l19 7v23c0 11-8 18-19 22-11-4-19-11-19-22V26Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M50 19v52" stroke="#fff" stroke-opacity=".18" stroke-width="1.8"/>
    <path d="M31 22 50 15" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
    <circle cx="33" cy="30" r="2" fill="#0d0a18" opacity=".5"/><circle cx="67" cy="30" r="2" fill="#0d0a18" opacity=".5"/>
    <circle cx="37" cy="64" r="2" fill="#0d0a18" opacity=".5"/><circle cx="63" cy="64" r="2" fill="#0d0a18" opacity=".5"/>
    <path d="M34 44h8M58 44h8" stroke="#0d0a18" stroke-opacity=".3" stroke-width="2"/>`),

  adv: A(SH2 + `
    <circle cx="50" cy="48" r="30" fill="url(#ag-glow)" opacity=".18"/>
    <path d="M50 12l24 9v30c0 16-11 25-24 30-13-5-24-14-24-30V21Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M50 20l16 6v24c0 11-7 17-16 21-9-4-16-10-16-21V26Z" fill="url(#ag-purple)" ${_st}/>
    <path d="M50 28l9 5v13l-9 12-9-12V33Z" fill="url(#ag-steelD)" ${_st}/>
    <circle cx="50" cy="42" r="5" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.8"/>
    <circle cx="50" cy="42" r="10" fill="url(#ag-glow)" opacity=".55"/>
    <path d="M32 26l-6 4M68 26l6 4" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
    <path d="M36 56l-4 8M64 56l4 8" stroke="#4cd8f2" stroke-opacity=".55" stroke-width="1.8" stroke-linecap="round"/>`),

  legend: A(SH2 + `
    <circle cx="50" cy="48" r="34" fill="url(#ag-glow)" opacity=".32"/>
    <path d="M24 27l11-7 6 9-11 8Z" fill="url(#ag-gold)" ${_st}/>
    <path d="M76 27l-11-7-6 9 11 8Z" fill="url(#ag-gold)" ${_st}/>
    <path d="M50 12l25 10v30c0 16-11 26-25 30-14-4-25-14-25-30V22Z" fill="url(#ag-gold)" ${_st}/>
    <path d="M50 20l17 7v23c0 12-8 19-17 23-9-4-17-11-17-23V27Z" fill="url(#ag-purple)" ${_st}/>
    <path d="M50 30l8 11-8 11-8-11Z" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.8"/>
    <path d="M50 26v3M50 54v3" stroke="#fff" stroke-opacity=".55" stroke-width="1.8"/>
    <path d="M30 22 50 14" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
    <circle cx="50" cy="41" r="13" fill="url(#ag-glow)" opacity=".45"/>`),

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
