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
<radialGradient id="ag-glow"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs></svg>`;
if (typeof document !== 'undefined' && !document.getElementById('art-defs')) {
  document.addEventListener('DOMContentLoaded', () => { document.body.insertAdjacentHTML('beforeend', ART_DEFS); });
}
const _st = 'stroke="#0d0a18" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"';
const A = (b) => `<svg class="art" viewBox="6 4 88 92" aria-hidden="true">${b}</svg>`;
const SH = '<ellipse cx="50" cy="90" rx="27" ry="5" fill="url(#ag-shadow)"/>';

const ART = {
  knife: A(SH + `
    <path d="M50 7 63 40 59 65 50 73 41 65 37 40Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M50 13 57 40 54 59 50 66Z" fill="#fff" opacity=".38"/>
    <path d="M50 20v42" stroke="#0d0a18" stroke-width="1.3" opacity=".3"/>
    <rect x="30" y="70" width="40" height="8" rx="4" fill="url(#ag-gold)" ${_st}/>
    <rect x="44" y="78" width="12" height="20" rx="6" fill="url(#ag-leather)" ${_st}/>
    <path d="M45 84h10M45 89h10" stroke="#0d0a18" stroke-width="1.5" opacity=".55"/>`),

  pistol: A(SH + `
    <path d="M18 33h52a9 9 0 0 1 9 9v12H18Z" fill="url(#ag-steel)" ${_st}/>
    <rect x="70" y="28" width="7" height="6" rx="1.5" fill="url(#ag-steelD)" ${_st}/>
    <rect x="24" y="28" width="6" height="6" rx="1.5" fill="url(#ag-steelD)" ${_st}/>
    <path d="M44 54h22l-5 28a5 5 0 0 1-5 4H44l3-14Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M46 56h9l-2 22h-6Z" fill="#0d0a18" opacity=".25"/>
    <path d="M52 58q11 1 12 11" fill="none" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M22 37h44" stroke="#fff" stroke-width="2.6" opacity=".45" stroke-linecap="round"/>`),

  rifle: A(SH + `
    <path d="M5 45l22-4v14L5 60Z" fill="url(#ag-wood)" ${_st}/>
    <path d="M27 41h31v17H27Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M58 46h31v6H58Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M58 36h24v5H58Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M36 58q3 13 0 21h12q3-11 1-21Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M62 58l9 16h-9Z" fill="url(#ag-wood)" ${_st}/>
    <rect x="85" y="35" width="4" height="12" rx="1" fill="#0d0a18"/>
    <path d="M30 45h24" stroke="#fff" stroke-width="2.2" opacity=".4" stroke-linecap="round"/>`),

  sniper: A(SH + `
    <path d="M4 49l23-5v17L4 63Z" fill="url(#ag-wood)" ${_st}/>
    <path d="M27 43h27v20H27Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M54 48h40v6H54Z" fill="url(#ag-steelD)" ${_st}/>
    <rect x="87" y="44" width="8" height="12" rx="2.5" fill="url(#ag-steelD)" ${_st}/>
    <rect x="31" y="26" width="38" height="12" rx="6" fill="url(#ag-steelD)" ${_st}/>
    <circle cx="35" cy="32" r="4.4" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.6"/>
    <rect x="46" y="37" width="5" height="8" fill="#0d0a18" opacity=".7"/>
    <path d="M72 56l-11 26M72 56l13 24" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M30 47h22" stroke="#fff" stroke-width="2" opacity=".4" stroke-linecap="round"/>`),

  tank: A(SH + `
    <rect x="10" y="64" width="76" height="20" rx="10" fill="url(#ag-steelD)" ${_st}/>
    <circle cx="24" cy="74" r="5" fill="url(#ag-steel)" ${_st}/><circle cx="40" cy="74" r="5" fill="url(#ag-steel)" ${_st}/>
    <circle cx="56" cy="74" r="5" fill="url(#ag-steel)" ${_st}/><circle cx="72" cy="74" r="5" fill="url(#ag-steel)" ${_st}/>
    <path d="M18 64l9-16h40l11 16Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M32 48q18-11 34-1l-2 7H34Z" fill="url(#ag-steel)" ${_st}/>
    <rect x="64" y="41" width="30" height="5.5" rx="2.5" fill="url(#ag-steelD)" ${_st}/>
    <rect x="88" y="38" width="7" height="11" rx="2.5" fill="url(#ag-steelD)" ${_st}/>
    <rect x="42" y="41" width="13" height="5" rx="2" fill="#0d0a18" opacity=".45"/>
    <path d="M22 60h44" stroke="#fff" stroke-width="2" opacity=".3"/>`),

  jet: A(SH + `
    <path d="M50 5 57 30 63 66 58 84H42L37 66 43 30Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M45 36 6 66l2 9 37-11Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M55 36 94 66l-2 9-37-11Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M44 72 32 86l18-5M56 72l12 14-18-5" fill="url(#ag-steelD)" ${_st}/>
    <ellipse cx="50" cy="30" rx="5" ry="8" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.8"/>
    <circle cx="50" cy="83" r="5.5" fill="url(#ag-cyan)" opacity=".85"/>`),

  clothes: A(SH + `
    <path d="M36 24l9-4h10l9 4 12 9-7 11-6-4v42H37V40l-6 4-7-11Z" fill="url(#ag-fabric)" ${_st}/>
    <path d="M43 20l7 9 7-9" fill="#0d0a18" opacity=".4"/>
    <path d="M50 34v50" stroke="#0d0a18" stroke-width="1.5" opacity=".3"/>
    <circle cx="50" cy="44" r="1.7" fill="#0d0a18" opacity=".5"/><circle cx="50" cy="54" r="1.7" fill="#0d0a18" opacity=".5"/>
    <circle cx="50" cy="64" r="1.7" fill="#0d0a18" opacity=".5"/>
    <path d="M40 78h20" stroke="#fff" stroke-width="1.6" opacity=".2"/>`),

  leather: A(SH + `
    <path d="M36 24l9-4h10l9 4 13 9-7 12-7-5v42H37V40l-7 5-7-12Z" fill="url(#ag-leather)" ${_st}/>
    <path d="M43 20l7 10 7-10" fill="#0d0a18" opacity=".45"/>
    <path d="M50 32v52" stroke="#f2c352" stroke-width="2" stroke-dasharray="3 3" opacity=".75"/>
    <path d="M37 44h9M37 56h9M37 68h9M54 44h9M54 56h9M54 68h9" stroke="#0d0a18" stroke-width="1.4" opacity=".35"/>
    <rect x="44" y="70" width="12" height="9" rx="2" fill="url(#ag-leather)" ${_st}/>`),

  vest: A(SH + `
    <path d="M37 20h26l5 8 11 7-7 12-9-5v40H37V42l-9 5-7-12 11-7Z" fill="url(#ag-olive)" ${_st}/>
    <path d="M40 20l10 9 10-9" fill="#0d0a18" opacity=".3"/>
    <path d="M40 34v44M60 34v44" stroke="#0d0a18" stroke-width="1.6" opacity=".3"/>
    <rect x="40" y="50" width="20" height="16" rx="3" fill="url(#ag-olive)" ${_st}/>
    <rect x="42" y="70" width="7" height="8" rx="1.6" fill="url(#ag-olive)" ${_st}/>
    <rect x="51" y="70" width="7" height="8" rx="1.6" fill="url(#ag-olive)" ${_st}/>
    <path d="M43 55h14" stroke="#fff" stroke-width="1.6" opacity=".2"/>`),

  field: A(SH + `
    <path d="M26 26l-12 7 7 11 11-6Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M74 26l12 7-7 11-11-6Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M50 12l26 9v30c0 15-11 24-26 29-15-5-26-14-26-29V21Z" fill="url(#ag-steel)" ${_st}/>
    <path d="M50 20l19 7v22c0 11-8 18-19 22-11-4-19-11-19-22V27Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M50 24v45" stroke="#0d0a18" stroke-width="1.6" opacity=".4"/>
    <circle cx="34" cy="30" r="2" fill="#0d0a18" opacity=".5"/><circle cx="66" cy="30" r="2" fill="#0d0a18" opacity=".5"/>
    <circle cx="38" cy="64" r="2" fill="#0d0a18" opacity=".5"/><circle cx="62" cy="64" r="2" fill="#0d0a18" opacity=".5"/>
    <path d="M36 34l9-5" stroke="#fff" stroke-width="2.2" opacity=".45" stroke-linecap="round"/>`),

  adv: A(SH + `
    <path d="M50 16l22 8v30c0 14-10 22-22 26-12-4-22-12-22-26V24Z" fill="url(#ag-steelD)" ${_st}/>
    <path d="M50 24l15 6v22c0 10-7 16-15 20-8-4-15-10-15-20V30Z" fill="url(#ag-purple)" ${_st}/>
    <path d="M50 32l9 5v14l-9 12-9-12V37Z" fill="url(#ag-steelD)" ${_st}/>
    <circle cx="50" cy="44" r="5" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.8"/>
    <circle cx="50" cy="44" r="9" fill="url(#ag-glow)" opacity=".55"/>
    <path d="M40 62h20" stroke="#fff" stroke-width="1.6" opacity=".25"/>`),

  legend: A(`
    <circle cx="50" cy="50" r="36" fill="url(#ag-glow)" opacity=".45"/>` + SH + `
    <path d="M26 28l10-6 6 8-10 8Z" fill="url(#ag-gold)" ${_st}/>
    <path d="M74 28l-10-6-6 8 10 8Z" fill="url(#ag-gold)" ${_st}/>
    <path d="M50 14l24 10v28c0 16-11 26-24 30-13-4-24-14-24-30V24Z" fill="url(#ag-gold)" ${_st}/>
    <path d="M50 22l16 7v21c0 11-7 18-16 22-9-4-16-11-16-22V29Z" fill="url(#ag-purple)" ${_st}/>
    <path d="M50 34l7 10-7 10-7-10Z" fill="url(#ag-cyan)" stroke="#0d0a18" stroke-width="1.8"/>
    <path d="M50 26v4M50 60v4" stroke="#fff" stroke-width="1.8" opacity=".5"/>`),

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

  coin: A(`
    <circle cx="50" cy="50" r="30" fill="url(#ag-gold)" ${_st}/>
    <circle cx="50" cy="50" r="21" fill="none" stroke="#7d5210" stroke-width="2" opacity=".6"/>
    <path d="M50 34v32M42 42h12a7 7 0 0 1 0 14H42" fill="none" stroke="#7d5210" stroke-width="3" stroke-linecap="round"/>`)
};
ART.weapon = [ART.knife, ART.pistol, ART.rifle, ART.sniper, ART.tank, ART.jet];
ART.armor = [ART.clothes, ART.leather, ART.vest, ART.field, ART.adv, ART.legend];
ART.food = { bread: ART.bread, meal: ART.meal, feast: ART.feast };
ART.case = (id) => (id === 'gold' ? ART.caseGold : ART.caseWar);
window.ART = ART;
