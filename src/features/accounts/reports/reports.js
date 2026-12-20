import { normalizeNumericText, nonnegativeMoney, positiveMoney, percentage, guaranteeForm } from '@/lib/financeRules';
import { validationMessage } from '@/components/FormErrors';
import Chart from 'chart.js/auto';
import { formatGregorianDate, formatInteger, formatNumber } from '@/lib/formatters';
import { financeTypeLabel } from '../model';
import { printDashboard } from './printDashboard';
import { reportEnglish } from './reportEnglish';

let reportLanguage = 'ar';

function reportText(text, ...values) {
  const translate = (part) => {
    if (reportLanguage !== 'en') return part;
    return (reportEnglish[part] ?? part).replace(/[٠-٩]/g, (digit) => String(AR_DIG.indexOf(digit)));
  };
  if (typeof text === 'string') return translate(text);
  let output = translate(text[0]);
  for (const [index, value] of values.entries()) {
    output += String(value) + translate(text[index + 1]);
  }
  return output;
}

let root = null,
  hostEl = null;
const dashboardStyles = `
@media screen{.wrap{font-size:.94rem}}
.wrap{border-radius:20px;border-top:8px solid var(--r-steel);box-shadow:0 2px 4px rgba(20,25,50,.05),0 16px 36px -20px rgba(20,25,50,.28)}
:host{--r-amber:#862834}
.kpi{border-radius:18px;box-shadow:0 2px 4px rgba(20,25,50,.05),0 12px 28px -18px rgba(20,25,50,.3)}
.kpi .val{font-family:"Readex Pro Variable","IBM Plex Sans Arabic",sans-serif;color:var(--r-steel)}
.sheet{border-radius:20px;border-top:6px solid var(--r-steel)}
fieldset{border-radius:16px;border-top:4px solid var(--r-steel)}
.chartbox{border-radius:16px;border-top:4px solid var(--r-steel)}
.rhead h1{color:var(--r-steel)}
`;

const CSS =
  ':host{display:block;\n  --r-bg:rgb(var(--surface2, 240 242 249));--r-surface:rgb(var(--surface, 255 255 255));--r-surface-2:rgb(var(--surface2, 240 242 249));\n  --r-ink:rgb(var(--ink, 20 24 40));--r-muted:rgb(var(--muted, 90 96 120));--r-line:rgb(var(--line, 205 211 230));\n  --r-steel:rgb(var(--accent, 42 51 126));--r-steel-2:rgb(var(--accent, 42 51 126) / .8);--r-steel-soft:rgb(var(--accent, 42 51 126) / .12);--r-amber:#B5651D;\n  --r-ok:rgb(var(--ok, 34 122 58));--r-ok-soft:rgb(var(--ok, 34 122 58) / .13);--r-warn:rgb(var(--warn, 201 104 10));--r-warn-soft:rgb(var(--warn, 201 104 10) / .14);\n  --r-bad:rgb(var(--crit, 192 38 38));--r-bad-soft:rgb(var(--crit, 192 38 38) / .12);--r-info:rgb(var(--muted, 90 96 120));--r-info-soft:rgb(var(--surface2, 240 242 249));\n  --r-onsteel:rgb(var(--onaccent, 255 255 255));\n  --r-font:inherit;\n  color:var(--r-ink);font-family:inherit;box-sizing:border-box}\n.wrap{font-size:15px;line-height:1.65;border:1px solid var(--r-line);border-radius:16px;background:var(--r-surface);overflow:clip}\n*,*::before,*::after{box-sizing:inherit}\nbutton,input,select{font:inherit;color:inherit}\n.n{direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums}\n:focus-visible{outline:3px solid var(--r-amber);outline-offset:2px}\n\n/* top bar */\n.top{position:relative;background:var(--r-steel);color:var(--r-onsteel);display:flex;align-items:center;gap:20px;padding:12px 24px;flex-wrap:wrap}\n.brand{font-weight:700;font-size:1.15rem;letter-spacing:0;display:flex;align-items:center;gap:10px}\n.brand .mark{width:14px;height:28px;background:var(--r-amber);display:inline-block;clip-path:polygon(0 0,100% 0,100% 100%,0 70%)}\n.meta{display:flex;gap:12px;margin-inline-start:auto;flex-wrap:wrap}\n.meta label{display:flex;align-items:center;gap:8px;font-size:.85rem;opacity:.95}\n.meta input{background:rgb(255 255 255 / .14);border:1px solid rgb(255 255 255 / .3);border-radius:4px;padding:5px 10px;width:190px;color:inherit}\n\n/* layout */\n.shell{display:grid;grid-template-columns:260px minmax(0,1fr);gap:0;background:var(--r-bg)}\nnav.side{position:sticky;top:calc(env(safe-area-inset-top,0px) + 64px);align-self:start;max-height:calc(100vh - 80px);overflow:auto;padding:22px 16px 40px;border-inline-start:0;border-inline-end:1px solid var(--r-line)}\nnav.side h2{font-size:.85rem;color:var(--r-muted);font-weight:600;margin:0 10px 10px}\nnav.side ol{list-style:none;margin:0;padding:0;counter-reset:r}\nnav.side li{counter-increment:r}\nnav.side button{width:100%;display:grid;grid-template-columns:28px 1fr 12px;align-items:center;gap:8px;text-align:start;background:none;border:0;border-radius:4px;padding:9px 10px;cursor:pointer;color:var(--r-ink);font-size:.93rem;line-height:1.35}\nnav.side button::before{content:counter(r);font-size:.78rem;color:var(--r-muted);font-variant-numeric:tabular-nums}\nnav.side li.dash button::before{content:"◆";color:var(--r-amber)}\nnav.side button:hover{background:var(--r-surface-2)}\nnav.side button[aria-current="true"]{background:var(--r-surface);box-shadow:inset -4px 0 0 var(--r-amber);font-weight:600}\n.dot{width:10px;height:10px;border-radius:50%;background:var(--r-line)}\n.dot.ok{background:var(--r-ok)}.dot.warn{background:var(--r-warn)}.dot.bad{background:var(--r-bad)}\nnav.side .legend{margin:20px 10px 0;font-size:.78rem;color:var(--r-muted);display:grid;gap:4px}\nnav.side .legend span{display:flex;align-items:center;gap:8px}\n\nmain{padding:28px 32px 80px;min-width:0}\n.rhead h1{font-size:1.9rem;line-height:1.25;margin:0 0 6px;font-weight:700}\n.rhead p{margin:0;color:var(--r-muted);max-width:70ch}\n.step{margin-top:30px}\n.step > h2{font-size:1.15rem;margin:0 0 14px;display:flex;align-items:baseline;gap:10px}\n.step > h2 .k{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--r-steel);color:var(--r-onsteel);font-size:.85rem}\n.note{font-size:.85rem;color:var(--r-muted);margin:-6px 0 16px}\n\n/* inputs */\n.groups{display:grid;gap:16px}\nfieldset{border:1px solid var(--r-line);background:var(--r-surface);border-radius:6px;padding:16px 18px 18px;margin:0;min-width:0}\nlegend{padding:0 8px;font-weight:600;font-size:.95rem;color:var(--r-steel)}\n.fgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px 16px}\n.fld{display:grid;gap:4px}\n.fld label{font-size:.83rem;color:var(--r-muted);line-height:1.35}\n.inwrap{display:flex;align-items:stretch;border:1px solid var(--r-line);border-radius:4px;background:var(--r-surface-2);overflow:hidden}\n.inwrap:focus-within{border-color:var(--r-steel-2)}\n.inwrap input,.inwrap select{flex:1;min-width:0;border:0;background:transparent;padding:7px 10px;outline:none}\n.inwrap input.num{direction:ltr;text-align:right;font-variant-numeric:tabular-nums}\n.inwrap .u{padding:7px 10px;font-size:.78rem;color:var(--r-muted);background:var(--r-bg);border-inline-start:1px solid var(--r-line);white-space:nowrap;display:flex;align-items:center}\n.tblwrap{overflow-x:auto;border:1px solid var(--r-line);border-radius:4px;background:var(--r-surface-2)}\ntable.in{border-collapse:collapse;width:100%;font-size:.86rem}\ntable.in th{background:var(--r-bg);font-weight:600;color:var(--r-muted);padding:7px 8px;text-align:start;white-space:nowrap;border-bottom:1px solid var(--r-line)}\ntable.in td{padding:3px 4px;border-bottom:1px solid var(--r-line)}\ntable.in input,table.in select{width:100%;min-width:90px;border:1px solid transparent;background:transparent;padding:5px 6px;border-radius:3px}\ntable.in input:focus,table.in select:focus{border-color:var(--r-steel-2);background:var(--r-surface);outline:none}\ntable.in input.num{direction:ltr;text-align:right;font-variant-numeric:tabular-nums}\ntable.in.wide input.num{min-width:104px}\ntable.in td:first-child input{min-width:170px}\ntable.in select{min-width:118px}\ntable.in td.del{width:34px;text-align:center}\n.icon-btn{border:0;background:none;color:var(--r-muted);cursor:pointer;font-size:1.1rem;line-height:1;padding:4px 8px;border-radius:3px}\n.icon-btn:hover{color:var(--r-bad);background:var(--r-bad-soft)}\n.addrow{margin-top:8px;background:none;border:1px dashed var(--r-line);border-radius:4px;padding:6px 14px;cursor:pointer;color:var(--r-steel)}\n.addrow:hover{border-color:var(--r-steel)}\n.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px;align-items:center}\n.btn{border:1px solid var(--r-steel);background:var(--r-surface);color:var(--r-steel);padding:9px 18px;border-radius:4px;cursor:pointer;font-weight:600}\n.btn.primary{background:var(--r-steel);color:var(--r-onsteel)}\n.btn:hover{filter:brightness(1.07)}\n.saved{font-size:.82rem;color:var(--r-muted)}\n\n/* report sheet */\n.sheet{background:var(--r-surface);border:1px solid var(--r-line);border-radius:6px;padding:30px 34px 36px}\n.sheet-head{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;border-bottom:2px solid var(--r-ink);padding-bottom:14px}\n.sheet-head h3{margin:0;font-size:1.45rem;line-height:1.3}\n.sheet-head .co{font-weight:600;color:var(--r-steel)}\n.sheet-head .pm{font-size:.86rem;color:var(--r-muted);text-align:end}\n.verdict{margin:22px 0 8px;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:26px;align-items:start}\n.verdict .lead{font-size:1.12rem;line-height:1.6;margin:0 0 12px;max-width:62ch}\n.scale{display:flex;height:16px;border-radius:3px;overflow:hidden;background:var(--r-line)}\n.scale i{display:block;height:100%}\n.scale .ok{background:var(--r-ok)}.scale .warn{background:var(--r-warn)}.scale .bad{background:var(--r-bad)}.scale .info{background:var(--r-info-soft)}\n.scale-key{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px;font-size:.85rem;color:var(--r-muted)}\n.scale-key b{color:var(--r-ink)}\n.watch{border-inline-start:3px solid var(--r-bad);padding-inline-start:14px}\n.watch h4{margin:0 0 6px;font-size:.92rem}\n.watch ul{margin:0;padding-inline-start:18px;font-size:.9rem}\n.watch li{margin-bottom:3px}\n.sec-title{font-size:1.08rem;margin:30px 0 12px;padding-bottom:6px;border-bottom:1px solid var(--r-line)}\n.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}\n.kpi{border:1px solid var(--r-line);border-inline-start:5px solid var(--r-info);border-radius:4px;padding:14px 16px 12px;background:var(--r-surface);display:flex;flex-direction:column}\n.kpi.ok{border-inline-start-color:var(--r-ok)}.kpi.warn{border-inline-start-color:var(--r-warn)}.kpi.bad{border-inline-start-color:var(--r-bad)}\n.kpi header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}\n.kpi h4{margin:0;font-size:.93rem;font-weight:600;line-height:1.4}\n.pill{font-size:.74rem;font-weight:600;padding:2px 9px;border-radius:20px;white-space:nowrap;background:var(--r-info-soft);color:var(--r-info)}\n.pill.ok{background:var(--r-ok-soft);color:var(--r-ok)}.pill.warn{background:var(--r-warn-soft);color:var(--r-warn)}.pill.bad{background:var(--r-bad-soft);color:var(--r-bad)}\n.kpi .val{font-size:1.65rem;font-weight:700;margin:6px 0 2px;line-height:1.3}\n.kpi .tgt{font-size:.78rem;color:var(--r-muted);margin:0 0 8px}\n.kpi .mean{font-size:.88rem;margin:0 0 8px;line-height:1.6}\n.kpi details{margin-top:auto;border-top:1px dashed var(--r-line);padding-top:6px}\n.kpi summary{cursor:pointer;font-size:.82rem;color:var(--r-steel);font-weight:600}\n.kpi dl{margin:8px 0 2px;font-size:.84rem}\n.kpi dt{font-weight:600;color:var(--r-muted);margin-top:6px}\n.kpi dd{margin:2px 0 0}\n.formula{background:var(--r-surface-2);border-radius:3px;padding:4px 8px;display:inline-block}\n.outwrap{overflow-x:auto}\ntable.out{border-collapse:collapse;width:100%;font-size:.88rem}\ntable.out th{text-align:start;background:var(--r-surface-2);color:var(--r-muted);font-weight:600;padding:8px 10px;border-bottom:1px solid var(--r-line);white-space:nowrap}\ntable.out td{padding:7px 10px;border-bottom:1px solid var(--r-line);vertical-align:top}\ntable.out td:not(:first-child),table.out th:not(:first-child){text-align:left}\ntable.out tr.total td{font-weight:700;border-top:2px solid var(--r-ink)}\ntable.out td.neg{color:var(--r-bad)}\n.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px}\n.chartbox{border:1px solid var(--r-line);border-radius:4px;padding:14px 16px}\n.chartbox h4{margin:0 0 2px;font-size:.95rem}\n.chartbox p{margin:0 0 10px;font-size:.8rem;color:var(--r-muted)}\n.chartbox .cv{position:relative;height:290px}\n.notes{font-size:.88rem;color:var(--r-muted);margin:14px 0 0;padding-inline-start:18px}\n.notes li{margin-bottom:4px}\n.empty{padding:40px;text-align:center;color:var(--r-muted);border:1px dashed var(--r-line);border-radius:6px}\n\n@media (max-width: 900px){\n  .shell{grid-template-columns:1fr}\n  nav.side{position:static;max-height:none;z-index:15;background:var(--r-bg);border:0;border-bottom:1px solid var(--r-line);padding:8px 10px;overflow-x:auto}\n  nav.side h2,nav.side .legend{display:none}\n  nav.side ol{display:flex;gap:6px;width:max-content}\n  nav.side button{grid-template-columns:auto auto 10px;white-space:nowrap;padding:7px 10px}\n  main{padding:20px 14px 60px}\n  .sheet{padding:20px 16px}\n  .verdict{grid-template-columns:1fr}\n  .meta input{width:150px}\n}\n@media (prefers-reduced-motion: no-preference){\n  .sheet.fresh{animation:rise .45s ease-out}\n  @keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}\n}\n@media print{\n  .top,nav.side,#inputStep,.actions,.rhead p{display:none !important}\n  .shell{display:block}\n  main{padding:0}\n  .sheet{border:0;padding:0}\n  .kpi details{display:block}\n  .kpi details > *{display:block}\n  .chartbox,.kpi{break-inside:avoid}\n}\n\n.live{border-color:var(--r-steel-2);background:linear-gradient(var(--r-steel-soft),var(--r-steel-soft)),var(--r-surface)}\n.live-status{margin:0 0 10px;font-size:.86rem;display:flex;align-items:center;gap:8px}\n.live-dot{width:8px;height:8px;border-radius:50%;background:var(--r-ok);display:inline-block;flex:0 0 auto}\n.note.small{font-size:.8rem;margin:8px 0 0}\n.lg-tools{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-bottom:10px;font-size:.86rem;color:var(--r-muted)}\n.lg-tools select,.lg-tools input{border:1px solid var(--r-line);border-radius:4px;background:var(--r-surface);padding:5px 8px;margin-inline-start:6px;color:var(--r-ink)}\n.tblwrap.lg{max-height:520px;overflow:auto}\n.tblwrap.lg thead th{position:sticky;top:0;z-index:1}\ntable.in td.ro{padding:6px 8px;white-space:nowrap;color:var(--r-ink)}\ntable.in td.ro.wide-txt{white-space:normal;min-width:180px;max-width:260px}\ntable.in td.neg{color:var(--r-bad)}\ntable.in input[type=date]{min-width:140px;direction:ltr}\ntable.in input.pctin{min-width:70px}\n.muted-cell{text-align:center;color:var(--r-muted);padding:16px!important}\n.days{font-size:.76rem;color:var(--r-muted);white-space:nowrap}\n.saved.bad{color:var(--r-bad)}\n.inwrap.auto{background:var(--r-steel-soft)}\n.inwrap.auto .u{color:var(--r-steel);font-weight:600}\na{color:var(--r-steel)}\n@media print{.wrap{border:0}.shell{background:none}}\n';
const SHELL =
  '\u003cdiv class="wrap" dir="rtl" lang="ar">\n\u003cheader class="top">\n  \u003cdiv class="brand">\u003cspan class="mark" aria-hidden="true">\u003c/span>التقارير المالية والتشغيلية\u003c/div>\n  \u003cdiv class="meta">\n    \u003clabel>الشركة \u003cinput id="company" type="text">\u003c/label>\n    \u003clabel>الفترة \u003cinput id="period" type="text">\u003c/label>\n  \u003c/div>\n\u003c/header>\n\u003cdiv class="shell">\n  \u003cnav class="side" aria-label="التقارير">\n    \u003ch2>التقارير\u003c/h2>\n    \u003col id="nav">\u003c/ol>\n    \u003cdiv class="legend">\n      \u003cspan>\u003ci class="dot ok">\u003c/i>كل المؤشرات أو معظمها سليمة\u003c/span>\n      \u003cspan>\u003ci class="dot warn">\u003c/i>مؤشرات تحت المراقبة\u003c/span>\n      \u003cspan>\u003ci class="dot bad">\u003c/i>مؤشر حرج واحد أو أكثر\u003c/span>\n    \u003c/div>\n  \u003c/nav>\n  \u003cmain id="main">\u003c/main>\n\u003c/div>\u003c/div>';

/* ===================== helpers ===================== */
const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
function n(v) {
  if (typeof v === 'number') return v;
  if (v === undefined || v === null) return 0;
  const s = normalizeNumericText(v).replace(/[,\s]/g, '');
  if (s === '') return 0;
  const x = parseFloat(s);
  return isFinite(x) ? x : 0;
}
const div = (a, b) => (b && isFinite(a) && isFinite(b) ? a / b : NaN);
const sum = (a) => a.reduce((s, x) => s + (isFinite(x) ? x : 0), 0);
const N = (s) => `<bdi dir="ltr" class="n">${s}</bdi>`;
function full(v) {
  if (!isFinite(v)) return '—';
  return N((v < 0 ? '−' : '') + formatInteger(Math.abs(v)));
}
function moneyTxt(v) {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v),
    s = v < 0 ? '−' : '';
  if (a >= 1e6) return s + (a / 1e6).toFixed(2) + reportText(' مليون');
  return s + formatInteger(a);
}
function money(v) {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v),
    s = v < 0 ? '−' : '';
  if (a >= 1e6) return N(s + (a / 1e6).toFixed(2)) + reportText(' مليون ر.س');
  return N(s + formatInteger(a)) + reportText(' ر.س');
}
function pct(v, d = 1) {
  return isFinite(v) ? N((v < 0 ? '−' : '') + (Math.abs(v) * 100).toFixed(d) + '%') : '—';
}
function fv(v, f) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  switch (f) {
    case 'pct':
      return pct(v);
    case 'pp':
      return N((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(1)) + reportText(' نقطة مئوية');
    case 'money':
      return money(v);
    case 'x':
      return N(v.toFixed(2));
    case 'times':
      return N(v.toFixed(2)) + reportText(' مرة');
    case 'days':
      return N(formatInteger(v)) + reportText(' يوم');
    case 'months':
      return N(v.toFixed(1)) + reportText(' شهر');
    case 'weeks':
      return N(v.toFixed(1)) + reportText(' أسبوع');
    case 'count':
      return N(formatInteger(v));
    case 'sarhr':
      return N(v.toFixed(0)) + reportText(' ر.س/ساعة');
    case 'rate':
      return N(v.toFixed(3)) + reportText(' وحدة/ساعة');
    case 'week':
      return reportText('الأسبوع ') + N(Math.round(v));
    default:
      return N(formatNumber(v, { maximumFractionDigits: 2 }));
  }
}
const ST_LABEL = { ok: 'سليم', warn: 'تحت المراقبة', bad: 'حرج', info: 'معلوماتي', na: 'غير متاح' };
/* K: build a KPI. rule {dir:'up'|'down', g, r, on?} */
function K(o) {
  let st = 'info';
  if (!isFinite(o.v)) st = 'na';
  else if (o.rule) {
    const x = o.rule.on !== undefined ? o.rule.on : o.v;
    if (!isFinite(x)) st = 'na';
    else if (o.rule.dir === 'up') st = x >= o.rule.g ? 'ok' : x < o.rule.r ? 'bad' : 'warn';
    else st = x <= o.rule.g ? 'ok' : x > o.rule.r ? 'bad' : 'warn';
  }
  o.st = st;
  if (!o.tgt && o.rule && o.rule.on === undefined) {
    const g = fv(o.rule.g, o.f),
      r = fv(o.rule.r, o.f);
    o.tgt =
      o.rule.dir === 'up' ? reportText`سليم عند ${g} فأكثر، وحرج دون ${r}` : reportText`سليم عند ${g} فأقل، وحرج فوق ${r}`;
    if (o.rule.r === Infinity) o.tgt = reportText`سليم عند ${g}، وأي قيمة أعلى تحت المراقبة`;
  }
  return o;
}
function meaningOf(k) {
  if (k.st === 'na') return reportText('أدخل المعطيات اللازمة لحساب هذا المؤشر.');
  if (typeof k.m === 'string') return k.m;
  if (Array.isArray(k.m)) return k.st === 'ok' ? k.m[0] : k.st === 'warn' ? k.m[1] : k.m[2];
  return '';
}
function cssv(name) {
  if (name === '--font') return getComputedStyle(hostEl).fontFamily;
  return getComputedStyle(hostEl).getPropertyValue(name.replace(/^--/, '--r-')).trim();
}
function statusPill(st) {
  return `<span class="pill ${st}">${reportText(ST_LABEL[st])}</span>`;
}

/* ===================== report definitions ===================== */
const P = (k, l, d, u, o) => ({ k, l, d, u: u === undefined ? reportText('ر.س') : u, o });
const A = (k, l, d, fn) => ({ k, l, d, u: reportText('ر.س'), auto: fn });
const WEEKS = Array.from({ length: 13 }, (_, i) => i + 1);
const M = (x) => Math.round(x * 1e6);

const createReports = () => [
  /* 1 ---------------------------------------------------------- */
  {
    id: 'exec',
    name: reportText('التقرير التنفيذي الشهري'),
    purpose:
      reportText('صورة واحدة للربحية والسيولة والمخاطر لمجلس الإدارة والرئيس التنفيذي. أدخل أرقام الفترة بعد الإقفال.'),
    groups: [
      {
        t: reportText('الإيرادات والتكاليف للفترة'),
        f: [
          P('rev', reportText('الإيراد الفعلي (بدون ضريبة)'), 23734357),
          P('revBud', reportText('الإيراد المخطط في الموازنة'), 31138358),
          P('direct', reportText('التكاليف المباشرة للمشاريع'), 19080000),
          P('overhead', reportText('المصاريف العمومية والإدارية'), 5900000),
          P('fin', reportText('تكاليف تمويل غير مضمّنة فيما سبق'), 0),
          P('days', reportText('عدد أيام الفترة'), 91, reportText('يوم')),
        ],
      },
      {
        t: reportText('المحفظة والمناقصات'),
        f: [
          P('backlog', reportText('الأعمال المتبقية من العقود القائمة (Backlog)'), 60000000),
          P('awards', reportText('قيمة العقود الجديدة المرساة في الفترة'), 15000000),
          P('tSub', reportText('عدد المناقصات المقدمة'), 12, reportText('عدد')),
          P('tWon', reportText('عدد المناقصات المرساة'), 2, reportText('عدد')),
          P('loss', reportText('عدد المشاريع ذات خسارة متوقعة'), 3, reportText('عدد')),
        ],
      },
      {
        t: reportText('المركز المالي في نهاية الفترة'),
        f: [
          P('ar', reportText('الذمم المدينة (العملاء)'), 42629000),
          A('cash', reportText('النقد في البنوك (من حسابات اللوحة)'), 2000000, (L) => L.cash),
          P('ca', reportText('إجمالي الأصول المتداولة'), 46366000),
          P('cl', reportText('إجمالي الخصوم المتداولة'), 52000000),
          A('facL', reportText('حدود التسهيلات المعتمدة (من شاشة الضمانات)'), 111767000, (L) => L.limTotal),
          A('facU', reportText('المستخدم من التسهيلات (من شاشة الضمانات)'), 93341403, (L) => L.usedTotal),
          P('fixed', reportText('الالتزامات الثابتة الشهرية (رواتب، إيجارات، أقساط)'), 6000000),
        ],
      },
    ],
    compute(f) {
      const gp = f.rev - f.direct,
        net = gp - f.overhead - f.fin,
        gm = div(gp, f.rev),
        months = f.days / 30.42,
        mrev = div(f.rev, months);
      const be = gm > 0 ? div(f.overhead + f.fin, gm) : NaN,
        avail = f.facL - f.facU;
      const k = [
        K({
          name: reportText('تحقيق الإيراد مقابل الموازنة'),
          v: div(f.rev, f.revBud),
          f: 'pct',
          rule: { dir: 'up', g: 0.95, r: 0.85 },
          formula: reportText('الإيراد الفعلي ÷ الإيراد المخطط'),
          what: reportText('مدى تنفيذ خطة المبيعات والإنجاز في الفترة.'),
          m: [
            reportText('الإيراد على المسار المخطط أو أعلى منه.'),
            reportText('الإيراد أقل من الخطة بفارق ملحوظ؛ راجع المشاريع المتأخرة في التنفيذ أو الفوترة.'),
            reportText('فجوة كبيرة عن الموازنة؛ إما تأخر في التنفيذ، أو تأخر في رفع المستخلصات، أو موازنة غير واقعية.'),
          ],
          act: reportText('تحليل الفجوة لكل مشروع: هل السبب تأخر تنفيذ أم تأخر فوترة؟ وإعادة إصدار التوقع (Forecast) للأشهر المتبقية.'),
        }),
        K({
          name: reportText('هامش الربح الإجمالي'),
          v: gm,
          f: 'pct',
          rule: { dir: 'up', g: 0.15, r: 0.08 },
          formula: reportText('(الإيراد − التكاليف المباشرة) ÷ الإيراد'),
          what: reportText('ما يتبقى من كل ريال إيراد بعد تكاليف المشاريع المباشرة لتغطية المصاريف العمومية والربح.'),
          m: [
            reportText('المشاريع تولّد هامشًا صحيًا يغطي المصاريف العمومية.'),
            reportText('الهامش رقيق؛ أي تجاوز إضافي في التكاليف سيحوّل النتيجة لخسارة.'),
            reportText('الهامش ضعيف جدًا؛ تسعير منخفض أو تجاوزات في التكلفة أو خسائر في مشاريع بعينها.'),
          ],
          act: reportText('مراجعة التكلفة المتوقعة عند الإكمال (EAC) لأقل خمسة مشاريع ربحية وإيقاف التجاوزات.'),
        }),
        K({
          name: reportText('صافي الربح'),
          v: net,
          f: 'money',
          rule: { dir: 'up', g: 0.05 * f.rev, r: 0, on: div(net, f.rev) },
          tgt: reportText('سليم عند هامش صافٍ 5% فأكثر، وحرج عند الخسارة'),
          formula: reportText('الإيراد − التكاليف المباشرة − المصاريف العمومية − تكاليف التمويل'),
          what: reportText('النتيجة النهائية للفترة بعد كل التكاليف.'),
          m: [
            reportText('الشركة تحقق ربحًا صافيًا جيدًا.'),
            reportText('الشركة رابحة لكن بهامش صافٍ أقل من 5%.'),
            reportText('الشركة تخسر في هذه الفترة؛ الهامش الإجمالي لا يغطي المصاريف العمومية.'),
          ],
          act: reportText('مقارنة الهامش الإجمالي بالمصاريف العمومية، والعمل على الطرفين: رفع الهامش وخفض العمومية.'),
        }),
        K({
          name: reportText('نسبة المصاريف العمومية إلى الإيراد'),
          v: div(f.overhead, f.rev),
          f: 'pct',
          rule: { dir: 'down', g: 0.12, r: 0.15 },
          formula: reportText('المصاريف العمومية والإدارية ÷ الإيراد'),
          what: reportText('حجم الهيكل الإداري مقارنة بحجم النشاط.'),
          m: [
            reportText('الهيكل الإداري متناسب مع حجم الأعمال.'),
            reportText('المصاريف العمومية مرتفعة نسبيًا؛ تحتاج متابعة.'),
            reportText('المصاريف العمومية تلتهم هامش المشاريع؛ الهيكل أكبر من حجم النشاط الحالي.'),
          ],
          act: reportText('تجميد التوظيف الإداري، ومراجعة أكبر 10 بنود عمومية، وتحديد هدف خفض بالريال.'),
        }),
        K({
          name: reportText('إيراد التعادل للفترة'),
          v: be,
          f: 'money',
          rule: { dir: 'up', g: 1.15, r: 1.0, on: div(f.rev, be) },
          tgt: reportText('سليم إذا تجاوز الإيراد الفعلي نقطة التعادل بـ 15%'),
          formula: reportText('(المصاريف العمومية + التمويل) ÷ نسبة هامش الربح الإجمالي'),
          what: reportText('الحد الأدنى من الإيراد اللازم لتغطية كل المصاريف دون ربح أو خسارة.'),
          m: [
            reportText('الإيراد الفعلي أعلى من نقطة التعادل بهامش أمان مريح.'),
            reportText('الإيراد فوق التعادل بقليل؛ هامش الأمان ضيق.'),
            reportText('الإيراد الفعلي أقل من نقطة التعادل، وهذا يفسر الخسارة.'),
          ],
          act: reportText('رفع الإيراد إلى مستوى التعادل أو خفض المصاريف العمومية حتى تنخفض نقطة التعادل تحت الإيراد المتوقع.'),
        }),
        K({
          name: reportText('أشهر تغطية الأعمال المتبقية'),
          v: div(f.backlog, mrev),
          f: 'months',
          rule: { dir: 'up', g: 12, r: 6 },
          formula: reportText('الأعمال المتبقية (Backlog) ÷ متوسط الإيراد الشهري'),
          what: reportText('عدد الأشهر التي تستطيع الشركة العمل خلالها من عقودها الحالية دون عقود جديدة.'),
          m: [
            reportText('المحفظة تضمن إيرادًا لسنة أو أكثر.'),
            reportText('التغطية متوسطة؛ يجب تكثيف المناقصات.'),
            reportText('المحفظة تنفد قريبًا؛ خطر انخفاض الإيراد خلال أشهر.'),
          ],
          act: reportText('خطة مناقصات بقيمة مستهدفة شهريًا، وأولوية للعقود طويلة الأجل (تشغيل وصيانة).'),
        }),
        K({
          name: reportText('نسبة العقود الجديدة إلى الإيراد (Book-to-Bill)'),
          v: div(f.awards, f.rev),
          f: 'x',
          rule: { dir: 'up', g: 1, r: 0.8 },
          formula: reportText('قيمة العقود الجديدة ÷ إيراد الفترة'),
          what: reportText('هل تنمو محفظة الأعمال أم تنكمش.'),
          m: [
            reportText('المحفظة تنمو: نكسب أعمالًا أكثر مما ننفذ.'),
            reportText('المحفظة شبه ثابتة أو تنكمش ببطء.'),
            reportText('المحفظة تنكمش بسرعة؛ ما ننفذه أكثر مما نكسبه.'),
          ],
          act: reportText('رفع عدد المناقصات المقدمة ومراجعة أسباب خسارة المناقصات الأخيرة.'),
        }),
        K({
          name: reportText('نسبة الفوز بالمناقصات'),
          v: div(f.tWon, f.tSub),
          f: 'pct',
          rule: { dir: 'up', g: 0.15, r: 0.08 },
          formula: reportText('عدد المناقصات المرساة ÷ عدد المناقصات المقدمة'),
          what: reportText('جودة التسعير واختيار الفرص المناسبة.'),
          m: [
            reportText('معدل فوز جيد.'),
            reportText('معدل فوز متوسط؛ راجع التسعير والفرص المختارة.'),
            reportText('معدل فوز منخفض؛ تسعير غير تنافسي أو مناقصات خارج نطاق قوة الشركة.'),
          ],
          act: reportText('تحليل آخر 10 مناقصات خاسرة: فرق السعر عن الفائز وسبب الخسارة.'),
        }),
        K({
          name: reportText('أيام التحصيل (DSO)'),
          v: div(f.ar, f.rev) * f.days,
          f: 'days',
          rule: { dir: 'down', g: 90, r: 120 },
          formula: reportText('(الذمم المدينة ÷ إيراد الفترة) × أيام الفترة'),
          what: reportText('متوسط عدد الأيام بين الفوترة والتحصيل.'),
          m: [
            reportText('التحصيل سريع ومنضبط.'),
            reportText('التحصيل بطيء نسبيًا ويضغط على السيولة.'),
            reportText('الذمم متراكمة لفترات طويلة؛ النقد محبوس لدى العملاء.'),
          ],
          act: reportText('تشكيل فريق تحصيل، وتصعيد الأرصدة المتأخرة على مستوى الإدارة العليا، ومتابعة أسبوعية.'),
        }),
        K({
          name: reportText('أشهر تغطية السيولة'),
          v: div(f.cash + avail, f.fixed),
          f: 'months',
          rule: { dir: 'up', g: 3, r: 1.5 },
          formula: reportText('(النقد + المتاح من التسهيلات) ÷ الالتزامات الثابتة الشهرية'),
          what: reportText('عدد الأشهر التي يمكن خلالها دفع الالتزامات الثابتة حتى لو توقف التحصيل.'),
          m: [
            reportText('سيولة كافية لثلاثة أشهر أو أكثر.'),
            reportText('السيولة محدودة؛ أي تأخر في التحصيل سيضغط على الرواتب والموردين.'),
            reportText('السيولة حرجة؛ خطر العجز عن سداد الالتزامات الثابتة.'),
          ],
          act: reportText('تفعيل التوقع النقدي لـ 13 أسبوعًا يوميًا، وتسريع التحصيل، والتفاوض على تسهيلات إضافية.'),
        }),
        K({
          name: reportText('نسبة استخدام التسهيلات البنكية'),
          v: div(f.facU, f.facL),
          f: 'pct',
          rule: { dir: 'down', g: 0.8, r: 0.9 },
          formula: reportText('المستخدم من التسهيلات ÷ الحدود المعتمدة'),
          what: reportText('كم استهلكت الشركة من قدرتها التمويلية.'),
          m: [
            reportText('يوجد هامش تمويلي مريح.'),
            reportText('الهامش التمويلي يضيق.'),
            reportText('التسهيلات شبه مستنفدة؛ لا مرونة لمواجهة أي تأخر.'),
          ],
          act: reportText('طلب زيادة الحدود أو فتح خط مع بنك جديد، وربط السحوبات بتحصيلات مؤكدة.'),
        }),
        K({
          name: reportText('النسبة الجارية'),
          v: div(f.ca, f.cl),
          f: 'x',
          rule: { dir: 'up', g: 1.2, r: 1.0 },
          formula: reportText('الأصول المتداولة ÷ الخصوم المتداولة'),
          what: reportText('قدرة الشركة على سداد التزاماتها قصيرة الأجل من أصولها قصيرة الأجل.'),
          m: [
            reportText('الأصول المتداولة تغطي الالتزامات بهامش أمان.'),
            reportText('التغطية ضعيفة.'),
            reportText('الالتزامات قصيرة الأجل تفوق الأصول المتداولة؛ خطر سيولة هيكلي.'),
          ],
          act: reportText('تحويل جزء من الالتزامات قصيرة الأجل إلى طويلة الأجل، أو ضخ رأس مال عامل من الشركاء.'),
        }),
        K({
          name: reportText('عدد المشاريع ذات خسارة متوقعة'),
          v: f.loss,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 0 },
          formula: reportText('عدد المشاريع التي تتجاوز تكلفتها المتوقعة عند الإكمال قيمة العقد'),
          what: reportText('المشاريع التي ستنتهي بخسارة إذا استمر الوضع.'),
          m: [
            reportText('لا توجد مشاريع خاسرة.'),
            '—',
            reportText('توجد مشاريع خاسرة؛ يجب إثبات الخسارة المتوقعة كاملة فورًا ووضع خطة تصحيح لكل مشروع.'),
          ],
          act: reportText('خطة تصحيح لكل مشروع خاسر: أوامر تغيير، مطالبات، إعادة تفاوض مع مقاولي الباطن.'),
        }),
      ];
      const lo = Math.min(0, net);
      return {
        kpis: k,
        tables: [
          {
            t: reportText('قائمة الدخل المختصرة'),
            head: [reportText('البند'), reportText('المبلغ (ر.س)'), reportText('% من الإيراد')],
            rows: [
              [reportText('الإيراد'), full(f.rev), pct(1)],
              [reportText('التكاليف المباشرة'), full(-f.direct), pct(div(f.direct, f.rev))],
              [reportText('مجمل الربح'), full(gp), pct(gm)],
              [reportText('المصاريف العمومية والإدارية'), full(-f.overhead), pct(div(f.overhead, f.rev))],
              [reportText('تكاليف التمويل'), full(-f.fin), pct(div(f.fin, f.rev))],
              { total: 1, c: [reportText('صافي الربح'), full(net), pct(div(net, f.rev))] },
              [reportText('الإيراد المخطط'), full(f.revBud), ''],
              [reportText('الفجوة عن الموازنة'), full(f.rev - f.revBud), pct(div(f.rev - f.revBud, f.revBud))],
            ],
          },
        ],
        charts: [
          {
            type: 'waterfall',
            t: reportText('من الإيراد إلى صافي الربح'),
            s: reportText('كل عمود يوضح ما يُقتطع من الإيراد حتى نصل للنتيجة.'),
            labels: [reportText('الإيراد'), reportText('التكاليف المباشرة'), reportText('المصاريف العمومية'), reportText('التمويل'), reportText('صافي الربح')],
            bars: [
              [0, f.rev, '--steel'],
              [gp, f.rev, '--bad'],
              [gp - f.overhead, gp, '--warn'],
              [net, gp - f.overhead, '--warn'],
              [lo, Math.max(0, net), net >= 0 ? '--ok' : '--bad'],
            ],
          },
          {
            type: 'doughnut',
            t: reportText('هيكل المصروفات'),
            s: reportText('توزيع إجمالي المصروفات بين المشاريع والإدارة والتمويل.'),
            labels: [reportText('تكاليف مباشرة'), reportText('مصاريف عمومية'), reportText('تمويل')],
            data: [f.direct, f.overhead, f.fin],
            colors: ['--steel', '--warn', '--bad'],
          },
        ],
      };
    },
  },
  /* 2 ---------------------------------------------------------- */
  {
    id: 'evm',
    name: reportText('أداء المشروع والقيمة المكتسبة'),
    purpose: reportText('لكل مشروع: كم أنجزنا مقابل المخطط، وكم صرفنا مقابل ما أنجزنا، وكم ستكلف الأعمال المتبقية.'),
    groups: [
      {
        t: reportText('بيانات المشروع'),
        f: [
          P('proj', reportText('اسم المشروع'), reportText('مشروع محطة معالجة (مثال)'), 'نص'),
          P('contract', reportText('قيمة العقد المعدلة (إيراد)'), 50000000),
          P('planPct', reportText('نسبة الإنجاز المخططة حتى تاريخه'), 55, '%'),
          P('actPct', reportText('نسبة الإنجاز الفعلية (بالقياس)'), 48, '%'),
          P('dur', reportText('مدة العقد'), 24, reportText('شهر')),
          P('elapsed', reportText('المدة المنقضية'), 13, reportText('شهر')),
        ],
      },
    ],
    tables: [
      {
        k: 'cats',
        t: reportText('التكاليف حسب البند (الموازنة المرجعية = مجموع عمود الموازنة)'),
        cols: [
          { k: 'name', l: reportText('بند التكلفة'), t: 'text' },
          { k: 'bud', l: reportText('الموازنة المعدلة'), t: 'num' },
          { k: 'act', l: reportText('التكلفة الفعلية حتى تاريخه'), t: 'num' },
          { k: 'com', l: reportText('التزامات مفتوحة (أوامر شراء)'), t: 'num' },
          { k: 'etc', l: reportText('التكلفة المتبقية المقدرة'), t: 'num' },
        ],
        d: [
          [reportText('مواد'), 16000000, 9200000, 2100000, 7600000],
          [reportText('عمالة مباشرة'), 9000000, 5400000, 0, 4600000],
          [reportText('مقاولو الباطن'), 10000000, 4800000, 3000000, 5900000],
          [reportText('معدات'), 3500000, 1900000, 0, 1800000],
          [reportText('مصاريف موقع غير مباشرة'), 2300000, 1200000, 0, 1200000],
          [reportText('احتياطي طوارئ'), 1200000, 0, 0, 600000],
        ],
      },
    ],
    compute(f, t) {
      const rows = t.cats,
        BAC = sum(rows.map((r) => r.bud)),
        AC = sum(rows.map((r) => r.act));
      const PV = (BAC * f.planPct) / 100,
        EV = (BAC * f.actPct) / 100,
        CPI = div(EV, AC),
        SPI = div(EV, PV);
      const EAC = AC + div(BAC - EV, CPI),
        bottomUp = sum(rows.map((r) => r.act + r.etc)),
        VAC = BAC - EAC,
        TCPI = div(BAC - EV, BAC - AC);
      const bidM = div(f.contract - BAC, f.contract),
        eacM = div(f.contract - EAC, f.contract),
        fcDur = div(f.dur, SPI);
      const k = [
        K({
          name: reportText('القيمة المكتسبة (EV)'),
          v: EV,
          f: 'money',
          formula: reportText('نسبة الإنجاز الفعلية × الموازنة الإجمالية (BAC)'),
          what: reportText('قيمة الأعمال المنجزة فعلًا بأسعار الموازنة.'),
          m: reportText`أنجزنا أعمالًا قيمتها بالموازنة ${moneyTxt(EV)} مقابل ${moneyTxt(PV)} مخطط لها (PV)، وصرفنا فعليًا ${moneyTxt(AC)} (AC).`,
        }),
        K({
          name: reportText('انحراف التكلفة (CV)'),
          v: EV - AC,
          f: 'money',
          rule: { dir: 'up', g: 0, r: -0.02 * BAC },
          formula: reportText('القيمة المكتسبة − التكلفة الفعلية'),
          what: reportText('هل صرفنا أكثر أو أقل من قيمة ما أنجزناه.'),
          m: [
            reportText('صرفنا أقل من قيمة ما أنجزناه؛ أداء تكلفة جيد.'),
            reportText('تجاوز بسيط في التكلفة.'),
            reportText('صرفنا أكثر بكثير من قيمة ما أنجزناه؛ تجاوز تكلفة حقيقي.'),
          ],
          act: reportText('تحديد البنود المسببة للتجاوز من جدول البنود، ومراجعة أسعار التوريد والإنتاجية.'),
        }),
        K({
          name: reportText('انحراف الجدول (SV)'),
          v: EV - PV,
          f: 'money',
          rule: { dir: 'up', g: 0, r: -0.05 * BAC },
          formula: reportText('القيمة المكتسبة − القيمة المخططة'),
          what: reportText('هل نحن متقدمون أو متأخرون عن الجدول بالقيمة.'),
          m: [
            reportText('المشروع على الجدول أو متقدم عليه.'),
            reportText('تأخير بسيط عن الجدول.'),
            reportText('تأخير كبير عن الجدول بالقيمة.'),
          ],
          act: reportText('خطة تسريع (موارد إضافية أو ورديات) وتقييم التعرض لغرامات التأخير.'),
        }),
        K({
          name: reportText('مؤشر أداء التكلفة (CPI)'),
          v: CPI,
          f: 'x',
          rule: { dir: 'up', g: 1, r: 0.95 },
          formula: reportText('القيمة المكتسبة ÷ التكلفة الفعلية'),
          what: reportText('ما نحصل عليه من أعمال مقابل كل ريال نصرفه.'),
          m: [
            reportText('كل ريال مصروف يحقق ريالًا أو أكثر من القيمة.'),
            reportText('الأداء أقل قليلًا من المخطط.'),
            reportText`كل ريال مصروف يحقق ${isFinite(CPI) ? CPI.toFixed(2) : '—'} ريال فقط من القيمة؛ إذا استمر الأداء فسيتجاوز المشروع موازنته.`,
          ],
          act: reportText('مراجعة ميدانية للبنود الأعلى تجاوزًا وإعادة تقدير التكلفة المتبقية.'),
        }),
        K({
          name: reportText('مؤشر أداء الجدول (SPI)'),
          v: SPI,
          f: 'x',
          rule: { dir: 'up', g: 1, r: 0.9 },
          formula: reportText('القيمة المكتسبة ÷ القيمة المخططة'),
          what: reportText('سرعة التنفيذ مقارنة بالخطة.'),
          m: [
            reportText('التنفيذ بالسرعة المخططة أو أسرع.'),
            reportText('التنفيذ أبطأ قليلًا من الخطة.'),
            reportText('التنفيذ أبطأ بكثير من الخطة.'),
          ],
          act: reportText('تحديث الجدول الزمني والمسار الحرج وتوفير الموارد للأنشطة المتأخرة.'),
        }),
        K({
          name: reportText('التكلفة المتوقعة عند الإكمال (EAC)'),
          v: EAC,
          f: 'money',
          rule: { dir: 'down', g: BAC, r: BAC * 1.05 },
          tgt: reportText('سليم إذا لم تتجاوز الموازنة الإجمالية، وحرج إذا تجاوزتها بأكثر من 5%'),
          formula: reportText('التكلفة الفعلية + (الموازنة − القيمة المكتسبة) ÷ CPI'),
          what: reportText('التكلفة النهائية المتوقعة للمشروع إذا استمر أداء التكلفة الحالي.'),
          m: [
            reportText('المشروع سينتهي ضمن موازنته.'),
            reportText('تجاوز متوقع محدود.'),
            reportText`المشروع متجه لتجاوز موازنته بنحو ${moneyTxt(EAC - BAC)}.`,
          ],
          act: reportText('مقارنة هذا التقدير بتقدير مدير المشروع من الأسفل للأعلى، واعتماد خطة خفض.'),
        }),
        K({
          name: reportText('التقدير من الأسفل للأعلى'),
          v: bottomUp,
          f: 'money',
          formula: reportText('مجموع (التكلفة الفعلية + التكلفة المتبقية المقدرة) لكل البنود'),
          what: reportText('تقدير مدير المشروع للتكلفة النهائية، للمقارنة مع التقدير الإحصائي.'),
          m: isFinite(EAC)
            ? bottomUp < EAC * 0.97
              ? reportText`تقدير مدير المشروع أقل من التقدير الإحصائي بـ ${moneyTxt(EAC - bottomUp)}؛ قد يكون متفائلًا ما لم يُبرَّر بتحسن فعلي في الأداء.`
              : reportText('التقديران متقاربان؛ التوقع موثوق نسبيًا.')
            : '',
        }),
        K({
          name: reportText('الانحراف عند الإكمال (VAC)'),
          v: VAC,
          f: 'money',
          rule: { dir: 'up', g: 0, r: -0.05 * BAC },
          formula: reportText('الموازنة الإجمالية − التكلفة المتوقعة عند الإكمال'),
          what: reportText('الوفر أو التجاوز المتوقع في نهاية المشروع.'),
          m: [reportText('وفر متوقع أو لا تجاوز.'), reportText('تجاوز متوقع محدود.'), reportText('تجاوز متوقع كبير يقتطع من ربح المشروع.')],
          act: reportText('تحديد مصادر استرداد: أوامر تغيير، مطالبات، إعادة تفاوض أسعار.'),
        }),
        K({
          name: reportText('مؤشر الأداء المطلوب (TCPI)'),
          v: TCPI,
          f: 'x',
          rule: { dir: 'down', g: 1, r: 1.1 },
          formula: reportText('(الموازنة − القيمة المكتسبة) ÷ (الموازنة − التكلفة الفعلية)'),
          what: reportText('كفاءة التكلفة المطلوبة في بقية المشروع لكي ننهيه ضمن الموازنة.'),
          m: [
            reportText('الالتزام بالموازنة ممكن بالأداء الحالي.'),
            reportText('يتطلب تحسنًا ملموسًا في الكفاءة.'),
            reportText('الأداء المطلوب غير واقعي؛ يجب إعادة تقدير الموازنة بدل افتراض تحسن غير ممكن.'),
          ],
          act: reportText('إعادة اعتماد موازنة واقعية وإبلاغ الإدارة بالأثر على الربح.'),
        }),
        K({
          name: reportText('تآكل هامش المشروع'),
          v: eacM - bidM,
          f: 'pp',
          rule: { dir: 'up', g: 0, r: -0.02 },
          formula: reportText('هامش الربح المتوقع عند الإكمال − هامش العطاء الأصلي'),
          what: reportText('كم فقد المشروع من هامشه منذ التسعير.'),
          m: [
            reportText`الهامش المتوقع ${pct(eacM)} مقابل ${pct(bidM)} في العطاء؛ الهامش محفوظ.`,
            reportText`الهامش المتوقع ${pct(eacM)} مقابل ${pct(bidM)} في العطاء؛ تآكل محدود.`,
            reportText`الهامش المتوقع ${pct(eacM)} فقط مقابل ${pct(bidM)} في العطاء؛ تآكل كبير.`,
          ],
          act: reportText('مراجعة افتراضات التسعير الأصلية لتجنب تكرار الخطأ في المناقصات القادمة.'),
        }),
        K({
          name: reportText('التأخير المتوقع'),
          v: fcDur - f.dur,
          f: 'months',
          rule: { dir: 'down', g: 0, r: 1 },
          formula: reportText('(مدة العقد ÷ SPI) − مدة العقد'),
          what: reportText('عدد الأشهر المتوقع أن يتأخر فيها المشروع عن موعده إذا استمرت سرعة التنفيذ الحالية.'),
          m: [
            reportText('لا تأخير متوقع.'),
            reportText('تأخير متوقع أقل من شهر.'),
            reportText('تأخير متوقع يعرّض الشركة لغرامات تأخير ويزيد التكاليف غير المباشرة.'),
          ],
          act: reportText('احتساب التعرض لغرامات التأخير في تقرير أوامر التغيير، وطلب تمديد زمني إن كان للتأخير سبب من العميل.'),
        }),
      ];
      const trs = rows.map((r) => {
        const eac = r.act + r.etc,
          vac = r.bud - eac;
        return [
          r.name,
          full(r.bud),
          full(r.act),
          full(r.com),
          full(r.etc),
          full(eac),
          { v: full(vac), neg: vac < 0 },
          pct(div(r.act, r.bud)),
          r.com > r.etc ? statusPill('warn').replace(reportText('تحت المراقبة'), reportText('الالتزامات أكبر من المتبقي')) : '',
        ];
      });
      trs.push({
        total: 1,
        c: [
          reportText('الإجمالي'),
          full(BAC),
          full(AC),
          full(sum(rows.map((r) => r.com))),
          full(sum(rows.map((r) => r.etc))),
          full(bottomUp),
          full(BAC - bottomUp),
          pct(div(AC, BAC)),
          '',
        ],
      });
      return {
        kpis: k,
        tables: [
          {
            t: reportText('جدول التكاليف حسب البند'),
            head: [
              reportText('البند'),
              reportText('الموازنة'),
              reportText('الفعلي'),
              reportText('الالتزامات'),
              reportText('المتبقي المقدر'),
              reportText('المتوقع عند الإكمال'),
              reportText('الانحراف'),
              reportText('% المنصرف'),
              reportText('تنبيه'),
            ],
            rows: trs,
          },
        ],
        charts: [
          {
            type: 'bar',
            t: reportText('القيمة المخططة والمكتسبة والتكلفة الفعلية'),
            s: reportText('المكتسبة أقل من الفعلية = تجاوز تكلفة، وأقل من المخططة = تأخير.'),
            labels: [reportText('المخططة (PV)'), reportText('المكتسبة (EV)'), reportText('الفعلية (AC)')],
            sets: [{ label: reportText('ر.س'), data: [PV, EV, AC], colors: ['--info', '--steel', '--warn'] }],
          },
          {
            type: 'bar',
            t: reportText('الموازنة مقابل المتوقع عند الإكمال لكل بند'),
            s: reportText('البنود التي يتجاوز فيها العمود الثاني الأول هي مصدر التجاوز.'),
            labels: rows.map((r) => r.name),
            sets: [
              { label: reportText('الموازنة'), data: rows.map((r) => r.bud), color: '--steel' },
              { label: reportText('المتوقع عند الإكمال'), data: rows.map((r) => r.act + r.etc), color: '--warn' },
            ],
          },
        ],
        notes: [
          reportText('يُقاس الإنجاز بالقياس الفعلي للكميات أو المراحل المعتمدة، وليس بنسبة الصرف.'),
          reportText('لمشاريع التشغيل والصيانة يُكتفى بمقارنة الإيراد والتكلفة الشهرية بالموازنة ومؤشرات مستوى الخدمة.'),
        ],
      };
    },
  },
  /* 3 ---------------------------------------------------------- */
  {
    id: 'wip',
    name: reportText('الأعمال تحت التنفيذ (WIP)'),
    purpose: reportText('الجسر بين ما أنجزناه وما فوترناه: يكشف الفوترة الزائدة والناقصة والربح المُثبت لكل مشروع.'),
    groups: [{ t: reportText('بيانات عامة'), f: [P('annRev', reportText('الإيراد السنوي للشركة'), 90000000)] }],
    tables: [
      {
        k: 'p',
        t: reportText('المشاريع القائمة'),
        cols: [
          { k: 'name', l: reportText('المشروع'), t: 'text' },
          { k: 'c', l: reportText('قيمة العقد المعدلة'), t: 'num' },
          { k: 'e', l: reportText('التكلفة المقدرة الإجمالية'), t: 'num' },
          { k: 'a', l: reportText('التكلفة الفعلية حتى تاريخه'), t: 'num' },
          { k: 'b', l: reportText('المفوتر حتى تاريخه'), t: 'num' },
        ],
        d: [
          [reportText('محطة معالجة'), 50000000, 46875000, 22500000, 21000000],
          [reportText('تشغيل وصيانة'), 18000000, 15800000, 9400000, 11800000],
          [reportText('أعمال كهربائية'), 12000000, 12600000, 6300000, 5200000],
          [reportText('مختبرات بيئية'), 25000000, 19500000, 8000000, 7100000],
        ],
      },
    ],
    compute(f, t) {
      const rs = t.p.map((r) => {
        const pc = Math.min(1, div(r.a, r.e)),
          earned = r.c * pc,
          ob = r.b - earned,
          exp = r.c - r.e,
          rec = exp < 0 ? exp : earned - r.a;
        return { ...r, pc, earned, ob, exp, rec, mg: div(exp, r.c) };
      });
      const over = sum(rs.map((r) => Math.max(0, r.ob))),
        under = sum(rs.map((r) => Math.max(0, -r.ob))),
        losses = rs.filter((r) => r.exp < 0);
      const tc = sum(rs.map((r) => r.c)),
        te = sum(rs.map((r) => r.e));
      const k = [
        K({
          name: reportText('إجمالي الفوترة الزائدة (التزامات عقود)'),
          v: over,
          f: 'money',
          formula: reportText('مجموع (المفوتر − الإيراد المكتسب) للمشاريع الموجبة'),
          what: reportText('نقد أو ذمم حصلنا عليها مقابل أعمال لم ننفذها بعد؛ هي التزام علينا تجاه العميل.'),
          m: reportText('الفوترة الزائدة ليست ربحًا؛ يجب ألا يُصرف نقدها على مشاريع أخرى لأن المشروع سيحتاجه لإكمال الأعمال.'),
        }),
        K({
          name: reportText('إجمالي الفوترة الناقصة (أصول عقود)'),
          v: under,
          f: 'money',
          formula: reportText('مجموع (الإيراد المكتسب − المفوتر) للمشاريع الموجبة'),
          what: reportText('أعمال نفذناها وصرفنا عليها ولم نفوترها بعد.'),
          m: reportText('هذا نقد محبوس داخل المشاريع؛ كل ريال هنا مموّل من سيولة الشركة أو من البنوك.'),
        }),
        K({
          name: reportText('الفوترة الناقصة إلى الإيراد السنوي'),
          v: div(under, f.annRev),
          f: 'pct',
          rule: { dir: 'down', g: 0.05, r: 0.1 },
          formula: reportText('الفوترة الناقصة ÷ الإيراد السنوي'),
          what: reportText('حجم الأعمال غير المفوترة نسبة لحجم الشركة.'),
          m: [
            reportText('مستوى طبيعي ناتج عن توقيت رفع المستخلصات.'),
            reportText('أعمال غير مفوترة كبيرة نسبيًا؛ راجع مواعيد رفع المستخلصات.'),
            reportText('نقص فوترة مزمن؛ إما تأخر إداري في المستخلصات، أو نزاع على الكميات، أو تكاليف متضخمة تخفي خسائر.'),
          ],
          act: reportText('رفع مستخلصات لكل الأعمال المنفذة خلال 7 أيام، ومراجعة الكميات المتنازع عليها مع الاستشاري.'),
        }),
        K({
          name: reportText('صافي الفوترة'),
          v: over - under,
          f: 'money',
          formula: reportText('الفوترة الزائدة − الفوترة الناقصة'),
          what: reportText('الموقف الصافي للمحفظة.'),
          m:
            over - under >= 0
              ? reportText('المحفظة مفوترة بأكثر من الإنجاز بالصافي؛ العملاء يمولون جزءًا من التنفيذ.')
              : reportText('المحفظة مفوترة بأقل من الإنجاز بالصافي؛ الشركة تمول التنفيذ من سيولتها.'),
        }),
        K({
          name: reportText('مشاريع ذات خسارة متوقعة'),
          v: losses.length,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 0 },
          formula: reportText('عدد المشاريع التي تكلفتها المقدرة أكبر من قيمة عقدها'),
          what: reportText('المشاريع الخاسرة التي يجب إثبات خسارتها كاملة فورًا.'),
          m: [
            reportText('لا توجد مشاريع خاسرة.'),
            '—',
            reportText`يوجد ${losses.length} مشروع خاسر بخسارة متوقعة ${moneyTxt(-sum(losses.map((r) => r.exp)))}؛ وفق المعايير تُثبت الخسارة كاملة الآن وليس على مدى التنفيذ.`,
          ],
          act: reportText('إثبات مخصص الخسارة المتوقعة، وخطة تصحيح لكل مشروع خاسر.'),
        }),
        K({
          name: reportText('الهامش الإجمالي المتوقع للمحفظة'),
          v: div(tc - te, tc),
          f: 'pct',
          rule: { dir: 'up', g: 0.12, r: 0.08 },
          formula: reportText('(مجموع قيم العقود − مجموع التكاليف المقدرة) ÷ مجموع قيم العقود'),
          what: reportText('الربح الإجمالي المتوقع من كل المشاريع القائمة عند إكمالها.'),
          m: [
            reportText('المحفظة القائمة تحمل هامشًا جيدًا.'),
            reportText('هامش المحفظة متوسط.'),
            reportText('هامش المحفظة ضعيف ولا يكفي لتغطية المصاريف العمومية.'),
          ],
          act: reportText('التركيز على المشاريع ذات الهامش الأعلى ومراجعة EAC للمشاريع الأضعف.'),
        }),
      ];
      const trs = rs.map((r) => [
        r.name,
        full(r.c),
        full(r.e),
        { v: full(r.exp), neg: r.exp < 0 },
        full(r.a),
        pct(r.pc),
        full(r.earned),
        full(r.b),
        r.ob >= 0 ? full(r.ob) : '',
        r.ob < 0 ? full(-r.ob) : '',
        { v: full(r.rec), neg: r.rec < 0 },
      ]);
      trs.push({
        total: 1,
        c: [
          reportText('الإجمالي'),
          full(tc),
          full(te),
          full(tc - te),
          full(sum(rs.map((r) => r.a))),
          '',
          full(sum(rs.map((r) => r.earned))),
          full(sum(rs.map((r) => r.b))),
          full(over),
          full(under),
          full(sum(rs.map((r) => r.rec))),
        ],
      });
      return {
        kpis: k,
        tables: [
          {
            t: reportText('جدول WIP'),
            head: [
              reportText('المشروع'),
              reportText('قيمة العقد'),
              reportText('التكلفة المقدرة'),
              reportText('الربح المتوقع'),
              reportText('التكلفة حتى تاريخه'),
              reportText('% الإنجاز'),
              reportText('الإيراد المكتسب'),
              reportText('المفوتر'),
              reportText('فوترة زائدة'),
              reportText('فوترة ناقصة'),
              reportText('الربح المُثبت'),
            ],
            rows: trs,
          },
        ],
        charts: [
          {
            type: 'bar',
            t: reportText('الإيراد المكتسب مقابل المفوتر لكل مشروع'),
            s: reportText('الفرق بين العمودين هو الفوترة الزائدة أو الناقصة.'),
            labels: rs.map((r) => r.name),
            sets: [
              { label: reportText('المكتسب'), data: rs.map((r) => r.earned), color: '--steel' },
              { label: reportText('المفوتر'), data: rs.map((r) => r.b), color: '--amber' },
            ],
          },
        ],
        notes: [
          reportText('نسبة الإنجاز محسوبة بطريقة التكلفة إلى التكلفة (Cost-to-Cost)؛ استبعد المواد المشتراة غير المركبة من التكلفة حتى لا تتضخم النسبة.'),
          reportText('الخسارة المتوقعة تُثبت كاملة في عمود الربح المُثبت بغض النظر عن نسبة الإنجاز.'),
        ],
      };
    },
  },
  /* 4 ---------------------------------------------------------- */
  {
    id: 'ar',
    name: reportText('المستخلصات والتحصيل وأعمار الذمم'),
    purpose: reportText('رحلة كل ريال من الإنجاز إلى البنك: مقدّم، معتمد، مفوتر، محصّل.'),
    groups: [
      {
        t: reportText('المستخلصات والتحصيل (من شاشة المستخلصات، تراكمي حتى اليوم)'),
        f: [
          A('submitted', reportText('قيمة المستخلصات المقدمة (كل المسجّلة)'), 25000000, (L) => L.inv.submitted),
          A(
            'certified',
            reportText('قيمة المستخلصات المعتمدة (المرحلة 4 فما بعد)'),
            23734357,
            (L) => L.inv.certified,
          ),
          P('certDays', reportText('متوسط أيام الاعتماد (من التقديم للاعتماد)'), 38, reportText('يوم')),
          A('opening', reportText('رصيد الذمم أول الفترة (صفر: الحساب تراكمي)'), 27900751, (L) => 0),
          A('invoiced', reportText('المفوتر (المستخلصات المعتمدة)'), 23734357, (L) => L.inv.certified),
          A('collected', reportText('المحصّل («تم التحصيل»)'), 9006108, (L) => L.inv.collected),
          A('rev90', reportText('المعتمد عن فترات انتهت خلال آخر 90 يومًا'), 23734357, (L) => L.inv.rev90),
        ],
      },
      {
        t: reportText('التركيز والمحتجزات والدفعات المقدمة'),
        f: [
          A('top5', reportText('أرصدة أكبر 5 جهات مالكة (من شاشة المستخلصات)'), 26000000, (L) => L.inv.top5),
          P('retDue', reportText('محتجزات انتهت فترة ضمانها ولم تُحصّل'), 1200000),
          P('advance', reportText('رصيد الدفعات المقدمة غير المسترد'), 14569000),
        ],
      },
    ],
    tables: [
      {
        k: 'aging',
        t: reportText('أعمار الذمم المدينة (معتمد غير محصّل، العمر من نهاية فترة المستخلص)'),
        fixed: true,
        auto: (L) => L.inv.aging,
        cols: [
          { k: 'b', l: reportText('الفئة'), t: 'text' },
          { k: 'v', l: reportText('الرصيد'), t: 'num' },
        ],
        d: [
          [reportText('0–30 يومًا'), 9500000],
          [reportText('31–60 يومًا'), 7800000],
          [reportText('61–90 يومًا'), 6200000],
          [reportText('91–180 يومًا'), 9100000],
          [reportText('181–365 يومًا'), 6400000],
          [reportText('أكثر من 365 يومًا'), 3629000],
        ],
      },
    ],
    compute(f, t) {
      const ag = t.aging.map((r) => r.v),
        AR = sum(ag),
        over180 = (ag[4] || 0) + (ag[5] || 0),
        over90 = (ag[3] || 0) + over180;
      const calc = f.opening + f.invoiced - f.collected;
      const k = [
        K({
          name: reportText('نسبة اعتماد المستخلصات'),
          v: div(f.certified, f.submitted),
          f: 'pct',
          rule: { dir: 'up', g: 0.95, r: 0.9 },
          formula: reportText('القيمة المعتمدة ÷ القيمة المقدمة'),
          what: reportText('كم يقبل الاستشاري أو العميل مما نطالب به.'),
          m: [
            reportText('المطالبات دقيقة ومقبولة.'),
            reportText('خصومات ملحوظة من المستخلصات.'),
            reportText('خصومات كبيرة؛ كميات مبالغ فيها أو أعمال غير موثقة أو خلاف على الأسعار.'),
          ],
          act: reportText('مراجعة أسباب الخصم مع الاستشاري وتوثيق الكميات قبل التقديم.'),
        }),
        K({
          name: reportText('دورة اعتماد المستخلص'),
          v: f.certDays,
          f: 'days',
          rule: { dir: 'down', g: 30, r: 45 },
          formula: reportText('تاريخ الاعتماد − تاريخ التقديم'),
          what: reportText('المدة التي يبقى فيها المستخلص لدى الاستشاري أو العميل قبل اعتماده.'),
          m: [
            reportText('اعتماد سريع.'),
            reportText('الاعتماد بطيء ويؤخر الفوترة.'),
            reportText('الاعتماد متأخر جدًا؛ النقد يتأخر قبل أن تبدأ مهلة السداد أصلًا.'),
          ],
          act: reportText('متابعة أسبوعية مع الاستشاري وتعيين مسؤول متابعة لكل مشروع.'),
        }),
        K({
          name: reportText('أيام التحصيل (DSO)'),
          v: div(AR, f.rev90) * 90,
          f: 'days',
          rule: { dir: 'down', g: 90, r: 120 },
          formula: reportText('(إجمالي الذمم ÷ إيراد آخر 90 يومًا) × 90'),
          what: reportText('متوسط عدد الأيام لتحويل الفاتورة إلى نقد.'),
          m: [
            reportText('تحصيل منضبط.'),
            reportText('تحصيل بطيء يضغط على السيولة.'),
            reportText('الذمم تعادل أكثر من أربعة أشهر من الإيراد؛ النقد محبوس لدى العملاء ويُموَّل بالقروض.'),
          ],
          act: reportText('خطة تحصيل لكل عميل بأرقام ومواعيد، وتصعيد ما يتجاوز 90 يومًا.'),
        }),
        K({
          name: reportText('كفاءة التحصيل'),
          v: div(f.collected, f.opening + f.invoiced),
          f: 'pct',
          rule: { dir: 'up', g: 0.85, r: 0.6 },
          formula: reportText('المحصّل ÷ (رصيد أول الفترة + المفوتر خلال الفترة)'),
          what: reportText('ما حصّلناه من إجمالي ما كان قابلًا للتحصيل في الفترة.'),
          m: [
            reportText('حصّلنا معظم المستحق.'),
            reportText('حصّلنا جزءًا متوسطًا من المستحق.'),
            reportText('حصّلنا جزءًا صغيرًا من المستحق؛ الرصيد يتراكم.'),
          ],
          act: reportText('تحديد أكبر 10 أرصدة وتعيين مسؤول تحصيل وموعد لكل منها.'),
        }),
        K({
          name: reportText('نسبة تحصيل فواتير الفترة'),
          v: div(f.collected, f.invoiced),
          f: 'pct',
          rule: { dir: 'up', g: 0.7, r: 0.5 },
          formula: reportText('المحصّل ÷ المفوتر خلال الفترة'),
          what: reportText('هل نحصّل بمعدل يوازي ما نفوتره.'),
          m: [
            reportText('التحصيل يواكب الفوترة.'),
            reportText('التحصيل أبطأ من الفوترة؛ الذمم تزيد.'),
            reportText('التحصيل أقل من نصف الفوترة؛ الذمم تتضخم بسرعة.'),
          ],
          act: reportText('ربط حوافز مدراء المشاريع بالتحصيل وليس بالفوترة فقط.'),
        }),
        K({
          name: reportText('تركّز الذمم في أكبر 5 عملاء'),
          v: div(f.top5, AR),
          f: 'pct',
          rule: { dir: 'down', g: 0.5, r: 0.6 },
          formula: reportText('أرصدة أكبر 5 عملاء ÷ إجمالي الذمم'),
          what: reportText('اعتماد السيولة على عدد قليل من العملاء.'),
          m: [reportText('الذمم موزعة.'), reportText('تركّز متوسط.'), reportText('تركّز عالٍ؛ تأخر عميل واحد كبير يهز السيولة كلها.')],
          act: reportText('متابعة تنفيذية مباشرة لأكبر العملاء، وتنويع قاعدة العملاء في المناقصات.'),
        }),
        K({
          name: reportText('الذمم المتأخرة أكثر من 180 يومًا'),
          v: div(over180, AR),
          f: 'pct',
          rule: { dir: 'down', g: 0.1, r: 0.2 },
          formula: reportText('أرصدة أكثر من 180 يومًا ÷ إجمالي الذمم'),
          what: reportText('نسبة الديون القديمة المعرضة لعدم التحصيل.'),
          m: [
            reportText('نسبة الديون القديمة منخفضة.'),
            reportText('ديون قديمة ملحوظة.'),
            reportText('جزء كبير من الذمم قديم؛ خطر تعثر ويستلزم دراسة مخصص الخسائر الائتمانية المتوقعة.'),
          ],
          act: reportText('خطاب مطالبة رسمي، وتسوية أو جدولة، ودراسة المخصص مع المراجع.'),
        }),
        K({
          name: reportText('محتجزات مستحقة غير محصّلة'),
          v: f.retDue,
          f: 'money',
          rule: { dir: 'down', g: 0, r: Infinity },
          formula: reportText('المحتجزات التي انتهت فترة ضمانها ولم تُصرف'),
          what: reportText('نقد مستحق لنا فعلًا ولم نطالب به أو لم يُصرف.'),
          m: [reportText('لا توجد محتجزات متأخرة.'), reportText('محتجزات مستحقة لم تُحصّل؛ نقد سهل التحصيل نسبيًا.'), '—'],
          act: reportText('تقديم طلب الإفراج عن المحتجزات وشهادة الاستلام النهائي خلال 15 يومًا.'),
        }),
        K({
          name: reportText('رصيد الدفعات المقدمة غير المسترد'),
          v: f.advance,
          f: 'money',
          formula: reportText('الدفعات المقدمة المستلمة − ما استُرد منها عبر المستخلصات'),
          what: reportText('التزام على الشركة يُخصم من المستخلصات القادمة، ومغطى عادة بخطاب ضمان دفعة مقدمة.'),
          m: reportText('هذا الرصيد سيخفض صافي التحصيل من المستخلصات القادمة؛ يجب أخذه في الحسبان في التوقع النقدي، والمطالبة بتخفيض خطاب الضمان كلما استُرد جزء.'),
        }),
      ];
      const trs = t.aging.map((r) => [r.b, full(r.v), pct(div(r.v, AR))]);
      trs.push({ total: 1, c: [reportText('الإجمالي'), full(AR), pct(1)] });
      const recon =
        Math.abs(calc - AR) < 1
          ? reportText('رصيد الذمم حسب الأعمار يطابق الرصيد المحسوب (أول الفترة + المفوتر − المحصّل).')
          : reportText`تنبيه مطابقة: الرصيد حسب الأعمار ${moneyTxt(AR)} والرصيد المحسوب ${moneyTxt(calc)}؛ الفرق ${moneyTxt(AR - calc)} يحتاج تسوية (إشعارات دائنة، خصومات، أرصدة افتتاحية).`;
      return {
        kpis: k,
        tables: [{ t: reportText('أعمار الذمم'), head: [reportText('الفئة'), reportText('الرصيد (ر.س)'), reportText('النسبة')], rows: trs }],
        charts: [
          {
            type: 'bar',
            t: reportText('أعمار الذمم المدينة'),
            s: reportText('كلما انتقل الرصيد نحو اليسار زادت صعوبة تحصيله.'),
            labels: t.aging.map((r) => r.b),
            sets: [
              {
                label: reportText('الرصيد'),
                data: ag,
                colors: ['--ok', '--ok', '--warn', '--warn', '--bad', '--bad', '--info'],
              },
            ],
          },
          {
            type: 'bar',
            t: reportText('من الفوترة إلى التحصيل'),
            s: reportText('المقدّم والمعتمد والمفوتر والمحصّل في الفترة.'),
            labels: [reportText('مقدّم'), reportText('معتمد'), reportText('مفوتر'), reportText('محصّل')],
            sets: [
              {
                label: reportText('ر.س'),
                data: [f.submitted, f.certified, f.invoiced, f.collected],
                colors: ['--info', '--steel', '--steel', '--ok'],
              },
            ],
          },
        ],
        notes: [
          recon,
          ...(LD && LD.inv
            ? [
                reportText`المصدر: شاشة المستخلصات (${LD.inv.n} مستخلص؛ ${LD.inv.nCert} معتمد، ${LD.inv.nColl} محصّل، ${LD.inv.nAR} معتمد غير محصّل). يتحدث التقرير تلقائيًا عند أي تعديل هناك.`,
                reportText('المستخلصات بلا تاريخ فترة تظهر في فئة «بدون تاريخ فترة» ولا تدخل في نسب التأخير.'),
              ]
            : []),
          reportText('للعملاء الحكوميين أضف حالة المعاملة على منصة اعتماد لكل رصيد متأخر.'),
        ],
      };
    },
  },
  /* 5 ---------------------------------------------------------- */
  {
    id: 'cash',
    name: reportText('التدفق النقدي المتوقع 13 أسبوعًا'),
    purpose: reportText('يكشف الأسبوع الذي سينخفض فيه النقد تحت الحد الآمن قبل وقوعه، في ثلاثة سيناريوهات.'),
    groups: [
      {
        t: reportText('الأرصدة والحدود'),
        f: [
          A('open', reportText('الرصيد النقدي الافتتاحي (من حسابات اللوحة)'), 2000000, (L) => L.cash),
          A('fac', reportText('المتاح من التسهيلات (من شاشة الضمانات)'), 18425597, (L) => Math.max(0, L.headroom)),
          P('minCash', reportText('الحد الأدنى الآمن للنقد'), 1500000),
          P('payroll', reportText('فاتورة الرواتب الشهرية'), 3200000),
        ],
      },
      {
        t: reportText('السيناريوهات ودقة التوقع'),
        f: [
          P('base', reportText('التحصيل في السيناريو الأساسي'), 85, '%'),
          P('worst', reportText('التحصيل في السيناريو المتشائم'), 65, '%'),
          P('lastFc', reportText('التحصيل المتوقع للأسبوع الماضي'), 5000000),
          P('lastAct', reportText('التحصيل الفعلي للأسبوع الماضي'), 3900000),
        ],
      },
    ],
    tables: [
      {
        k: 'lines',
        t: reportText('بنود التدفق الأسبوعي (عامل السيناريو يُطبّق على بنود تحصيل العملاء فقط)'),
        wide: true,
        cols: [
          { k: 'name', l: reportText('البند'), t: 'text' },
          { k: 'type', l: reportText('النوع'), t: 'sel', o: ['تحصيل عملاء', 'داخل آخر', 'خارج'] },
          ...WEEKS.map((w) => ({ k: 'w' + w, l: reportText('أ') + w, t: 'num' })),
        ],
        d: [
          [
            reportText('تحصيلات العملاء'),
            'تحصيل عملاء',
            ...[1.8, 1.2, 3.75, 1.35, 1.5, 4.65, 1.05, 1.65, 4.2, 1.35, 1.95, 3.9, 1.5].map(M),
          ],
          [reportText('سحوبات تمويل فواتير'), 'داخل آخر', ...[0, 1.5, 0, 0, 1.0, 0, 0, 1.2, 0, 0, 1.0, 0, 0].map(M)],
          [reportText('ضخ من الشركاء'), 'داخل آخر', ...[0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 0, 0, 0].map(M)],
          [reportText('رواتب ومستحقات العاملين'), 'خارج', ...[0, 0, 0, 3.2, 0, 0, 0, 3.2, 0, 0, 0, 0, 3.2].map(M)],
          [
            reportText('موردون'),
            'خارج',
            ...[0.9, 0.7, 1.1, 0.6, 0.9, 1.2, 0.6, 0.8, 1.0, 0.7, 0.9, 1.1, 0.8].map(M),
          ],
          [reportText('مقاولو الباطن'), 'خارج', ...[0, 0.6, 0, 0.8, 0, 0.7, 0, 0.6, 0, 0.9, 0, 0.6, 0].map(M)],
          [reportText('أقساط وفوائد بنكية'), 'خارج', ...[0, 0, 0.95, 0, 0, 0, 0.95, 0, 0, 0, 0.95, 0, 0].map(M)],
          [reportText('ضرائب وزكاة وتأمينات'), 'خارج', ...[0, 0, 0, 0.6, 0, 0, 0, 0, 0.6, 0, 0, 0, 0].map(M)],
          [reportText('إيجارات ومصاريف أخرى'), 'خارج', ...Array(13).fill(0.25).map(M)],
        ],
      },
    ],
    compute(f, t) {
      const run = (fac) => {
        let bal = f.open;
        return WEEKS.map((w) => {
          let inn = 0,
            out = 0;
          t.lines.forEach((l) => {
            const v = l['w' + w];
            if (l.type === 'خارج') out += v;
            else inn += l.type === 'تحصيل عملاء' ? v * fac : v;
          });
          bal += inn - out;
          return { inn, out, net: inn - out, bal };
        });
      };
      const best = run(1),
        base = run(f.base / 100),
        worst = run(f.worst / 100);
      const minB = Math.min(...base.map((x) => x.bal)),
        minW = Math.min(...worst.map((x) => x.bal)),
        minWk = base.findIndex((x) => x.bal === minB) + 1;
      const below = base.filter((x) => x.bal < f.minCash).length,
        totIn = sum(base.map((x) => x.inn)),
        totOut = sum(base.map((x) => x.out));
      const avgBurn = (totOut - totIn) / 13,
        runway = avgBurn > 0 ? Math.min(52, div(f.open + f.fac, avgBurn)) : 52;
      const k = [
        K({
          name: reportText('أدنى رصيد متوقع (السيناريو الأساسي)'),
          v: minB,
          f: 'money',
          rule: { dir: 'up', g: f.minCash, r: 0 },
          tgt: reportText`سليم إذا بقي فوق الحد الآمن (${moneyTxt(f.minCash)})، وحرج إذا صار سالبًا`,
          formula: reportText('أقل رصيد ختامي أسبوعي خلال 13 أسبوعًا'),
          what: reportText('أخطر نقطة في السيولة خلال الفترة القادمة.'),
          m: [
            reportText('الرصيد يبقى فوق الحد الآمن طوال الفترة.'),
            reportText`الرصيد ينخفض تحت الحد الآمن في الأسبوع ${minWk}.`,
            reportText`الرصيد يصبح سالبًا في الأسبوع ${minWk}؛ ستحتاج سحبًا من التسهيلات أو تأجيل مدفوعات قبل هذا الأسبوع.`,
          ],
          act: reportText('تحديد المدفوعات القابلة للتأجيل والتحصيلات القابلة للتسريع قبل أسبوع الحد الأدنى، وترتيب السحب البنكي مسبقًا.'),
        }),
        K({
          name: reportText('أسبوع أدنى رصيد'),
          v: minWk,
          f: 'week',
          formula: reportText('الأسبوع الذي يقع فيه أدنى رصيد'),
          what: reportText('الموعد الذي يجب الاستعداد له.'),
          m: reportText`استعد لهذا الأسبوع قبل أسبوعين على الأقل؛ غالبًا يتزامن مع دفع الرواتب أو الأقساط.`,
        }),
        K({
          name: reportText('أسابيع تحت الحد الآمن'),
          v: below,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 3 },
          formula: reportText('عدد الأسابيع التي ينخفض فيها الرصيد عن الحد الآمن'),
          what: reportText('مدة التعرض لضغط السيولة.'),
          m: [
            reportText('لا أسابيع تحت الحد الآمن.'),
            reportText('ضغط سيولة مؤقت.'),
            reportText('ضغط سيولة ممتد؛ المشكلة هيكلية وليست توقيتًا فقط.'),
          ],
          act: reportText('خطة سيولة شاملة: تحصيل، جدولة موردين، وتمويل إضافي.'),
        }),
        K({
          name: reportText('صافي التدفق خلال 13 أسبوعًا'),
          v: totIn - totOut,
          f: 'money',
          rule: { dir: 'up', g: 0, r: -f.minCash },
          tgt: reportText('سليم إذا كان موجبًا'),
          formula: reportText('إجمالي الداخل − إجمالي الخارج (السيناريو الأساسي)'),
          what: reportText('هل تولّد الشركة نقدًا أم تستهلكه في الفترة القادمة.'),
          m: [
            reportText('الشركة تولّد نقدًا صافيًا.'),
            reportText('الشركة تستهلك نقدًا بقدر محدود.'),
            reportText('الشركة تستهلك نقدًا بمعدل يتجاوز الحد الآمن.'),
          ],
          act: reportText('مراجعة كل مشروع سالب النقد وخطة لتحويله لموجب.'),
        }),
        K({
          name: reportText('مدة الصمود النقدي'),
          v: runway,
          f: 'weeks',
          rule: { dir: 'up', g: 13, r: 6 },
          formula: reportText('(النقد + المتاح من التسهيلات) ÷ متوسط صافي الصرف الأسبوعي'),
          what: reportText('كم أسبوعًا تستطيع الشركة الاستمرار بالموارد المتاحة إذا استمر معدل الصرف.'),
          m: [
            runway >= 52
              ? reportText('الموارد تكفي لسنة أو أكثر بمعدل الصرف الحالي (الحد الأقصى المعروض 52 أسبوعًا).')
              : reportText('الموارد تكفي لأكثر من ربع سنة.'),
            reportText('الموارد تكفي لفترة متوسطة.'),
            reportText('الموارد تنفد خلال أقل من 6 أسابيع.'),
          ],
          act: reportText('تفعيل السيناريو المتشائم وخطة الطوارئ النقدية.'),
        }),
        K({
          name: reportText('السيولة الكاملة في السيناريو المتشائم'),
          v: minW + f.fac,
          f: 'money',
          rule: { dir: 'up', g: f.minCash, r: 0 },
          tgt: reportText('سليم إذا بقيت فوق الحد الآمن بعد استخدام كل التسهيلات'),
          formula: reportText('أدنى رصيد في السيناريو المتشائم + المتاح من التسهيلات'),
          what: reportText('هل تصمد الشركة إذا تراجع التحصيل واستُخدمت كل الحدود البنكية.'),
          m: [
            reportText('تصمد الشركة حتى في الحالة المتشائمة.'),
            reportText('تصمد بهامش ضيق.'),
            reportText('في الحالة المتشائمة لا تكفي التسهيلات؛ يلزم ضخ من الشركاء أو تمويل جديد.'),
          ],
          act: reportText('ترتيب مصدر تمويل احتياطي (ضخ شركاء أو خط جديد) قبل الحاجة إليه.'),
        }),
        K({
          name: reportText('تغطية الرواتب من النقد'),
          v: div(f.open, f.payroll),
          f: 'months',
          rule: { dir: 'up', g: 1.5, r: 1 },
          formula: reportText('الرصيد النقدي ÷ فاتورة الرواتب الشهرية'),
          what: reportText('قدرة النقد الحالي وحده على دفع الرواتب.'),
          m: [
            reportText('النقد يغطي الرواتب بهامش.'),
            reportText('النقد يغطي رواتب شهر تقريبًا.'),
            reportText('النقد الحالي لا يغطي رواتب شهر واحد دون تحصيل أو سحب.'),
          ],
          act: reportText('تخصيص التحصيلات الأولى لحساب الرواتب.'),
        }),
        K({
          name: reportText('انحراف توقع التحصيل'),
          v: div(Math.abs(f.lastAct - f.lastFc), f.lastFc),
          f: 'pct',
          rule: { dir: 'down', g: 0.1, r: 0.2 },
          formula: reportText('|الفعلي − المتوقع| ÷ المتوقع للأسبوع الماضي'),
          what: reportText('دقة التوقع؛ توقع غير دقيق لا يمكن الاعتماد عليه في القرارات.'),
          m: [
            reportText('التوقع دقيق.'),
            reportText('التوقع يحتاج تحسينًا.'),
            reportText('التوقع غير موثوق؛ غالبًا متفائل في مواعيد التحصيل.'),
          ],
          act: reportText('إلزام مدراء المشاريع بتأكيد مواعيد التحصيل كتابيًا مع العميل قبل إدراجها.'),
        }),
      ];
      const head = [reportText('البيان'), ...WEEKS.map((w) => reportText('أ') + w)];
      const rows = [
        [reportText('الداخل'), ...base.map((x) => full(x.inn))],
        [reportText('الخارج'), ...base.map((x) => full(-x.out))],
        [reportText('الصافي'), ...base.map((x) => ({ v: full(x.net), neg: x.net < 0 }))],
        {
          total: 1,
          c: [reportText('الرصيد الختامي'), ...base.map((x) => ({ v: full(x.bal), neg: x.bal < f.minCash }))],
        },
      ];
      return {
        kpis: k,
        tables: [{ t: reportText('ملخص التدفق الأسبوعي (السيناريو الأساسي)'), head, rows }],
        charts: [
          {
            type: 'line',
            t: reportText('الرصيد النقدي الختامي في ثلاثة سيناريوهات'),
            s: reportText('الخط المتقطع هو الحد الأدنى الآمن؛ أي نقطة تحته تحتاج إجراء مسبقًا.'),
            labels: WEEKS.map((w) => reportText('أ') + w),
            sets: [
              { label: reportText('متفائل (تحصيل 100%)'), data: best.map((x) => x.bal), color: '--ok' },
              { label: reportText`أساسي (${f.base}%)`, data: base.map((x) => x.bal), color: '--steel' },
              { label: reportText`متشائم (${f.worst}%)`, data: worst.map((x) => x.bal), color: '--bad' },
              { label: reportText('الحد الآمن'), data: WEEKS.map(() => f.minCash), color: '--muted', dash: true },
            ],
          },
        ],
        notes: [reportText('حدّث الجدول كل أحد: احذف الأسبوع المنتهي، وأضف أسبوعًا جديدًا، وقارن الفعلي بالمتوقع.')],
      };
    },
  },
  /* 6 ---------------------------------------------------------- */
  {
    id: 'bank',
    live: true,
    name: reportText('التسهيلات البنكية وخطابات الضمان'),
    purpose:
      reportText('تُقرأ حدود البنوك وخطابات الضمان والتمويلات والنقد تلقائيًا من شاشة الضمانات، وأي تعديل هنا يُحفظ هناك فورًا.'),
    groups: [
      {
        t: reportText('الربحية والهيكل المالي (سنوي، إدخال يدوي)'),
        f: [
          P('ebitda', reportText('EBITDA لآخر 12 شهرًا'), 6000000),
          P('interest', reportText('مصروف الفوائد والعمولات السنوي'), 6500000),
          P('otherDebt', reportText('قروض أخرى غير مسجلة في اللوحة (مثل قرض عفيف طويل الأجل)'), 14490000),
          P('equity', reportText('حقوق الملكية'), 40000000),
        ],
      },
      {
        t: reportText('الاحتياج والتعهدات'),
        f: [
          P('need8', reportText('صافي الصرف المتوقع خلال 8 أسابيع'), 16000000),
          P('breach', reportText('عدد التعهدات البنكية المخالفة'), 0, reportText('عدد')),
        ],
      },
    ],
    compute(f) {
      const L = liveData();
      if (!L)
        return {
          kpis: [],
          tables: [],
          charts: [],
          notes: [reportText('بيانات شاشة الضمانات لم تصل بعد. انتظر لحظات حتى يكتمل التحميل.')],
        };
      const b = L.banks,
        capRows = b.filter((x) => x.cap > 0);
      const Lim = sum(capRows.map((x) => x.cap)),
        Used = sum(capRows.map((x) => x.used)),
        H = sum(capRows.map((x) => x.remain));
      const utils = capRows
          .map((x) => ({ x, u: div(x.used, x.cap) }))
          .filter((o) => isFinite(o.u))
          .sort((a, c) => c.u - a.u),
        top = utils[0];
      const rates = bankRates();
      const rated = b.filter((x) => isFinite(rates[x.key]) && x.used > 0);
      const wc = div(
        sum(rated.map((x) => (x.used * rates[x.key]) / 100)),
        sum(rated.map((x) => x.used)),
      );
      const act = L.lgs.filter((g) => g.act),
        exp30 = act.filter((g) => g.days !== null && g.days <= 30),
        exp60 = act.filter((g) => g.days !== null && g.days <= 60);
      const expiredOpen = L.lgs.filter((g) => g.st === 'expired'),
        margins = sum(act.map((g) => g.margin));
      const debt = L.debt + f.otherDebt,
        noCap = b.filter((x) => !x.cap && x.used > 0);
      const k = [
        K({
          name: reportText('نسبة استخدام الحدود'),
          v: div(Used, Lim),
          f: 'pct',
          rule: { dir: 'down', g: 0.8, r: 0.9 },
          formula: reportText('(الضمانات السارية + التمويلات القائمة) ÷ الحدود المعتمدة'),
          what: reportText('كم استُهلك من الحدود البنكية المسجلة في شاشة الضمانات.'),
          m: [reportText('هامش تمويلي مريح.'), reportText('الهامش يضيق؛ خطط للتفاوض على زيادة الحدود.'), reportText('الحدود شبه مستنفدة.')],
          act: reportText('التفاوض على زيادة الحدود قبل الحاجة، أو إضافة بنك جديد، والإفراج عن الضمانات المنتهية.'),
        }),
        K({
          name: reportText('المتاح من الحدود'),
          v: H,
          f: 'money',
          rule: { dir: 'up', g: 1, r: 0.5, on: div(H, f.need8) },
          tgt: reportText('سليم إذا غطى صافي صرف 8 أسابيع'),
          formula: reportText('مجموع (الحد − الضمانات السارية − التمويلات القائمة) للبنوك ذات الحدود'),
          what: reportText('هل يكفي المتاح لتغطية احتياجات الشهرين القادمين.'),
          m: [
            reportText('المتاح يغطي احتياج الشهرين القادمين.'),
            reportText('المتاح يغطي جزءًا من الاحتياج.'),
            reportText('المتاح لا يغطي نصف احتياج الشهرين القادمين.'),
          ],
          act: reportText('تأمين مصدر تمويل إضافي فورًا وربط الصرف بالتحصيل.'),
        }),
        K({
          name: reportText('أعلى استخدام لبنك واحد'),
          v: top ? top.u : NaN,
          f: 'pct',
          rule: { dir: 'down', g: 0.9, r: 0.95 },
          formula: reportText('المستخدم ÷ الحد لكل بنك، وتُعرض أعلى قيمة'),
          what: reportText('هل يوجد بنك وصل لسقفه فلا يمكن إصدار ضمان أو سحب تمويل جديد منه.'),
          m: [
            reportText('لا يوجد بنك عند سقفه.'),
            reportText('بنك يقترب من سقفه.'),
            reportText`${top ? esc(top.x.label) : ''} عند سقفه أو تجاوزه؛ أي ضمان أو تمويل جديد يجب أن يتجه لبنك آخر.`,
          ],
          act: reportText('توجيه الإصدارات الجديدة للبنوك ذات الهامش، والتفاوض على رفع حد البنك المستنفد.'),
        }),
        K({
          name: reportText('خطابات ضمان تنتهي خلال 30 يومًا'),
          v: sum(exp30.map((g) => g.amount)),
          f: 'money',
          rule: { dir: 'down', g: 0, r: Infinity },
          formula: reportText('مجموع قيم الضمانات السارية التي تنتهي خلال 30 يومًا'),
          what: reportText('ضمانات تحتاج قرار تمديد أو إفراج عاجل.'),
          m: [
            reportText('لا ضمانات تنتهي خلال 30 يومًا.'),
            reportText`${exp30.length} ضمان تنتهي خلال 30 يومًا؛ قرر التمديد أو الإفراج لكل منها الآن.`,
            '—',
          ],
          act: reportText('مراجعة القائمة أدناه: تمديد المطلوب منها، وطلب الإفراج عن الباقي.'),
        }),
        K({
          name: reportText('خطابات ضمان تنتهي خلال 60 يومًا'),
          v: sum(exp60.map((g) => g.amount)),
          f: 'money',
          formula: reportText('مجموع قيم الضمانات السارية التي تنتهي خلال 60 يومًا'),
          what: reportText('حجم الضمانات التي ستحتاج إجراء خلال شهرين.'),
          m: reportText`${exp60.length} ضمان بقيمة ${moneyTxt(sum(exp60.map((g) => g.amount)))}؛ كل إفراج منها يعيد مساحة للحد البنكي.`,
        }),
        K({
          name: reportText('ضمانات منتهية لم تُلغَ أو تُصفَّ'),
          v: expiredOpen.length,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 5 },
          formula: reportText('عدد الضمانات المتجاوزة لتاريخ انتهائها دون حالة ملغى أو مصفى'),
          what: reportText('ضمانات انتهت ولم يُستلم أصلها أو يُغلق ملفها؛ قد يظل البنك يحتسبها ويحجز هامشها.'),
          m: [
            reportText('السجل نظيف.'),
            reportText`${expiredOpen.length} ضمان منتهٍ بقيمة ${moneyTxt(sum(expiredOpen.map((g) => g.amount)))} يحتاج إغلاقًا.`,
            reportText`${expiredOpen.length} ضمان منتهٍ بقيمة ${moneyTxt(sum(expiredOpen.map((g) => g.amount)))}؛ استرجاع الأصول وإغلاقها يحرر الحدود والهوامش.`,
          ],
          act: reportText('استرجاع أصول الضمانات من المستفيدين، وتحديث الحالة إلى ملغى في السجل.'),
        }),
        K({
          name: reportText('الهوامش النقدية المحجوزة'),
          v: margins,
          f: 'money',
          formula: reportText('مجموع مبالغ الهامش للضمانات السارية'),
          what: reportText('نقد للشركة محجوز لدى البنوك وغير متاح للاستخدام.'),
          m: reportText`نقد محجوز بقيمة ${moneyTxt(margins)}؛ طالب بالإفراج عن هامش كل ضمان فور انتهاء غرضه.`,
        }),
        K({
          name: reportText('متوسط تكلفة التمويل المرجح'),
          v: wc,
          f: 'pct',
          formula: reportText('مجموع (المستخدم × التكلفة السنوية للبنك) ÷ إجمالي المستخدم'),
          what: reportText('متوسط ما تدفعه الشركة سنويًا على كل ريال مستخدم. أدخل التكلفة لكل بنك في جدول الحدود.'),
          m: isFinite(wc)
            ? reportText`كل مليون ريال مستخدم يكلف نحو ${formatInteger(wc * 1e6)} ريال سنويًا؛ قارنها بهامش المشاريع.`
            : reportText('أدخل التكلفة السنوية لكل بنك لحساب هذا المؤشر.'),
        }),
        K({
          name: reportText('تغطية الفوائد'),
          v: div(f.ebitda, f.interest),
          f: 'times',
          rule: { dir: 'up', g: 2.5, r: 1.5 },
          formula: reportText('EBITDA ÷ مصروف الفوائد'),
          what: reportText('قدرة الأرباح التشغيلية على خدمة الدين.'),
          m: [
            reportText('الأرباح تغطي الفوائد بأمان.'),
            reportText('التغطية ضعيفة.'),
            reportText('الأرباح التشغيلية لا تغطي الفوائد بشكل كافٍ؛ البنوك تعتبر هذا مؤشر خطر.'),
          ],
          act: reportText('خفض الدين عالي التكلفة وتحسين الهامش التشغيلي.'),
        }),
        K({
          name: reportText('الدين إلى حقوق الملكية'),
          v: div(debt, f.equity),
          f: 'times',
          rule: { dir: 'down', g: 2, r: 3 },
          formula: reportText('(التمويلات القائمة في اللوحة + القروض الأخرى) ÷ حقوق الملكية'),
          what: reportText('مدى اعتماد الشركة على الاقتراض مقارنة بأموال الشركاء.'),
          m: [
            reportText('الرافعة المالية مقبولة.'),
            reportText('رافعة مرتفعة؛ راجع تعهدات البنوك.'),
            reportText('رافعة عالية جدًا تحد من قدرة الاقتراض مستقبلًا.'),
          ],
          act: reportText('دراسة تحويل جزء من تمويل الشركاء إلى رأس مال، أو زيادة رأس المال.'),
        }),
        K({
          name: reportText('صافي الدين إلى EBITDA'),
          v: div(debt - L.cash, f.ebitda),
          f: 'times',
          rule: { dir: 'down', g: 3, r: 4 },
          formula: reportText('(إجمالي الدين − صافي النقد في الحسابات) ÷ EBITDA'),
          what: reportText('عدد سنوات الأرباح التشغيلية اللازمة لسداد صافي الدين.'),
          m: [
            reportText('مستوى دين قابل للخدمة.'),
            reportText('مستوى دين مرتفع.'),
            reportText('الدين يتجاوز قدرة الأرباح على سداده في مدة معقولة.'),
          ],
          act: reportText('خطة خفض دين مرتبطة بتحصيل الذمم القديمة.'),
        }),
        K({
          name: reportText('مخالفات التعهدات البنكية'),
          v: f.breach,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 0 },
          formula: reportText('عدد التعهدات غير الملتزم بها'),
          what: reportText('شروط البنك المالية (مثل نسب الدين والتغطية).'),
          m: [reportText('لا مخالفات.'), '—', reportText('مخالفة تعهد قد تسمح للبنك بطلب السداد أو تجميد الحد.')],
          act: reportText('إبلاغ المجلس فورًا وطلب تنازل (Waiver) من البنك قبل نهاية الفترة.'),
        }),
      ];
      const trs = b.map((x) => {
        const u = div(x.used, x.cap);
        const st = !x.cap ? 'info' : u >= 0.95 ? 'bad' : u > 0.9 ? 'warn' : 'ok';
        return [
          esc(x.label),
          full(x.cap),
          full(x.guar),
          full(x.liab),
          full(x.used),
          x.cap ? { v: full(x.remain), neg: x.remain < 0 } : '',
          x.cap ? pct(u) : '',
          full(x.margin),
          isFinite(rates[x.key]) ? N(rates[x.key].toFixed(2) + '%') : '',
          statusPill(st).replace(reportText('معلوماتي'), reportText('بلا حد مسجل')),
        ];
      });
      trs.push({
        total: 1,
        c: [
          reportText('الإجمالي'),
          full(Lim),
          full(sum(b.map((x) => x.guar))),
          full(sum(b.map((x) => x.liab))),
          full(sum(b.map((x) => x.used))),
          full(H),
          pct(div(Used, Lim)),
          full(sum(b.map((x) => x.margin))),
          pct(wc, 2),
          '',
        ],
      });
      const types = {};
      act.forEach((g) => {
        const t = financeTypeLabel(g.type, reportLanguage) || reportText('غير محدد');
        types[t] = types[t] || { n: 0, v: 0, m: 0 };
        types[t].n++;
        types[t].v += g.amount;
        types[t].m += g.margin;
      });
      const typeRows = Object.entries(types)
        .sort((a, c) => c[1].v - a[1].v)
        .map(([t, o]) => [
          esc(t),
          N(o.n),
          full(o.v),
          pct(div(o.v, sum(act.map((g) => g.amount)))),
          full(o.m),
        ]);
      const soon = exp60
        .slice()
        .sort((a, c) => a.days - c.days)
        .map((g) => [
          esc(g.number || '—'),
          esc(g.bankLabel),
          esc(g.beneficiary),
          full(g.amount),
          N(g.expiry),
          { v: N(g.days) + reportText(' يوم'), neg: g.days <= 30 },
        ]);
      const months = [];
      const now = new Date();
      for (let i = 0; i < 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        months.push({
          y: d.getFullYear(),
          m: d.getMonth(),
          label: formatGregorianDate(d, reportLanguage, { month: 'short', year: '2-digit' }),
          v: 0,
        });
      }
      act.forEach((g) => {
        if (!g.expiry) return;
        const d = new Date(g.expiry);
        const mo = months.find((x) => x.y === d.getFullYear() && x.m === d.getMonth());
        if (mo) mo.v += g.amount;
      });
      const notes = [
        reportText`المصدر: شاشة الضمانات (${L.lgs.length} ضمان، ${L.nLiab} تمويل قائم، ${b.length} بنك). يُحدَّث التقرير تلقائيًا عند أي تعديل هناك.`,
        reportText('المستخدم من كل حد = الضمانات السارية (عدا ضمانات التمويل) + التمويلات غير المسددة، بنفس طريقة شاشة الضمانات.'),
      ];
      if (noCap.length)
        notes.push(
          reportText`بنوك عليها التزامات دون حد مسجل: ${noCap.map((x) => esc(x.label)).join('، ')}. أضف حدودها في جدول الحدود.`,
        );
      if (L.mode === 'browser')
        notes.push(reportText('تُحفظ التعديلات في هذا المتصفح.'));
      else if (L.mode !== 'db')
        notes.push(reportText('اللوحة تعمل في وضع العرض المحلي؛ التعديلات لن تُحفظ في قاعدة البيانات.'));
      return {
        kpis: k,
        tables: [
          {
            t: reportText('التسهيلات حسب البنك'),
            head: [
              reportText('البنك'),
              reportText('الحد'),
              reportText('ضمانات سارية'),
              reportText('تمويلات قائمة'),
              reportText('المستخدم'),
              reportText('المتاح'),
              reportText('الاستخدام'),
              reportText('الهوامش'),
              reportText('التكلفة'),
              reportText('الحالة'),
            ],
            rows: trs,
          },
          {
            t: reportText('الضمانات السارية حسب النوع'),
            head: [reportText('النوع'), reportText('العدد'), reportText('القيمة'), reportText('النسبة'), reportText('الهوامش')],
            rows: typeRows,
          },
          ...(soon.length
            ? [
                {
                  t: reportText('ضمانات تنتهي خلال 60 يومًا'),
                  head: [reportText('الرقم'), reportText('البنك'), reportText('المستفيد'), reportText('القيمة'), reportText('تاريخ الانتهاء'), reportText('المتبقي')],
                  rows: soon,
                },
              ]
            : []),
        ],
        charts: [
          {
            type: 'hbar',
            stacked: true,
            t: reportText('استخدام الحد لكل بنك'),
            s: reportText('الجزء الأخضر هو المتاح؛ البنوك التي لا أخضر فيها لا تقبل إصدارات جديدة.'),
            labels: capRows.map((x) => x.label),
            sets: [
              { label: reportText('ضمانات سارية'), data: capRows.map((x) => x.guar), color: '--steel' },
              { label: reportText('تمويلات قائمة'), data: capRows.map((x) => x.liab), color: '--warn' },
              { label: reportText('المتاح'), data: capRows.map((x) => Math.max(0, x.remain)), color: '--ok' },
            ],
          },
          {
            type: 'bar',
            t: reportText('قيمة الضمانات السارية حسب شهر الانتهاء'),
            s: reportText('الأشهر ذات الأعمدة العالية تحتاج تجهيزًا مسبقًا للتمديد أو الإفراج.'),
            labels: months.map((x) => x.label),
            sets: [{ label: reportText('القيمة'), data: months.map((x) => x.v), color: '--steel' }],
          },
        ],
        notes,
      };
    },
  },
  /* 7 ---------------------------------------------------------- */
  {
    id: 'ap',
    name: reportText('الموردون ومقاولو الباطن'),
    purpose: reportText('من ندفع له ولماذا، مع حماية المشاريع من توقف التوريد وربط الدفع بالتحصيل.'),
    groups: [
      {
        t: reportText('الذمم الدائنة'),
        f: [
          P('ap', reportText('رصيد الذمم الدائنة'), 13572000),
          P('purch90', reportText('المشتريات والتكاليف الآجلة لآخر 90 يومًا'), 14000000),
          P('overdue', reportText('أرصدة تجاوزت تاريخ استحقاقها'), 6800000),
          P('stop', reportText('موردون أوقفوا أو هددوا بإيقاف التوريد'), 2, reportText('عدد')),
        ],
      },
      {
        t: reportText('مقاولو الباطن والالتزامات'),
        f: [
          P('paidSubs', reportText('المدفوع لمقاولي الباطن'), 5200000),
          P('collSubs', reportText('المحصّل من العملاء عن نفس أعمالهم'), 4100000),
          P('openPO', reportText('أوامر شراء وعقود مفتوحة'), 9000000),
          P('remBud', reportText('الموازنة المتبقية للبنود نفسها'), 8200000),
        ],
      },
      {
        t: reportText('الأسعار والتركز'),
        f: [
          P('actCost', reportText('تكلفة المشتريات بالأسعار الفعلية'), 7450000),
          P('budCost', reportText('تكلفة نفس الكميات بأسعار الموازنة'), 7100000),
          P('top5', reportText('مشتريات أكبر 5 موردين (سنوي)'), 21000000),
          P('annPurch', reportText('إجمالي المشتريات السنوية'), 48000000),
        ],
      },
    ],
    tables: [
      {
        k: 'aging',
        t: reportText('أعمار الذمم الدائنة'),
        fixed: true,
        cols: [
          { k: 'b', l: reportText('الفئة'), t: 'text' },
          { k: 'v', l: reportText('الرصيد'), t: 'num' },
        ],
        d: [
          [reportText('0–30 يومًا'), 3100000],
          [reportText('31–60 يومًا'), 2400000],
          [reportText('61–90 يومًا'), 1272000],
          [reportText('أكثر من 90 يومًا'), 6800000],
        ],
      },
    ],
    compute(f, t) {
      const ag = t.aging.map((r) => r.v),
        AP = sum(ag);
      const k = [
        K({
          name: reportText('أيام السداد للموردين (DPO)'),
          v: div(f.ap, f.purch90) * 90,
          f: 'days',
          rule: { dir: 'down', g: 90, r: 120 },
          formula: reportText('(الذمم الدائنة ÷ مشتريات آخر 90 يومًا) × 90'),
          what: reportText('متوسط المدة التي تأخذها الشركة لسداد الموردين.'),
          m: [
            reportText('السداد منتظم.'),
            reportText('السداد بطيء؛ قد يرفع الموردون الأسعار أو يشترطون الدفع المقدم.'),
            reportText('السداد متأخر جدًا؛ خطر توقف التوريد والإضرار بسمعة الشركة.'),
          ],
          act: reportText('جدولة سداد متفق عليها كتابيًا مع الموردين الحرجين.'),
        }),
        K({
          name: reportText('نسبة الأرصدة المتأخرة'),
          v: div(f.overdue, f.ap),
          f: 'pct',
          rule: { dir: 'down', g: 0.15, r: 0.3 },
          formula: reportText('الأرصدة المتجاوزة لتاريخ الاستحقاق ÷ إجمالي الذمم الدائنة'),
          what: reportText('حجم الالتزامات المستحقة فورًا.'),
          m: [
            reportText('معظم الالتزامات ضمن مواعيدها.'),
            reportText('جزء ملحوظ متأخر.'),
            reportText('جزء كبير من الالتزامات متأخر؛ ضغط مباشر على السيولة والعلاقات.'),
          ],
          act: reportText('خطة سداد شهرية للمتأخرات بالأولوية، تُدرج في التوقع النقدي.'),
        }),
        K({
          name: reportText('موردون في حالة إيقاف توريد'),
          v: f.stop,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 0 },
          formula: reportText('عدد الموردين الذين أوقفوا أو هددوا بالإيقاف'),
          what: reportText('خطر مباشر على تنفيذ المشاريع.'),
          m: [
            reportText('لا يوجد خطر توقف توريد.'),
            '—',
            reportText('توقف التوريد يعني توقف التنفيذ، ثم تأخر الفوترة، ثم أزمة سيولة أعمق.'),
          ],
          act: reportText('سداد جزئي فوري للموردين الحرجين على المسار الحرج.'),
        }),
        K({
          name: reportText('الدفع لمقاولي الباطن مقابل التحصيل'),
          v: div(f.paidSubs, f.collSubs),
          f: 'x',
          rule: { dir: 'down', g: 1, r: 1.1 },
          formula: reportText('المدفوع لمقاولي الباطن ÷ المحصّل من العميل عن أعمالهم'),
          what: reportText('هل ندفع لمقاولي الباطن قبل أن نحصّل من العميل.'),
          m: [
            reportText('الدفع مربوط بالتحصيل.'),
            reportText('الشركة تموّل مقاولي الباطن جزئيًا.'),
            reportText('الشركة تدفع لمقاولي الباطن أكثر مما حصّلت عن أعمالهم؛ تموّلهم من سيولتها.'),
          ],
          act: reportText('تطبيق مبدأ الدفع عند التحصيل في عقود الباطن الجديدة.'),
        }),
        K({
          name: reportText('الالتزامات المفتوحة مقابل الموازنة المتبقية'),
          v: div(f.openPO, f.remBud),
          f: 'x',
          rule: { dir: 'down', g: 1, r: 1.1 },
          formula: reportText('أوامر الشراء والعقود المفتوحة ÷ الموازنة المتبقية'),
          what: reportText('هل التزمنا بأكثر مما تبقى في الموازنة.'),
          m: [
            reportText('الالتزامات ضمن الموازنة.'),
            reportText('الالتزامات تقترب من الموازنة المتبقية أو تتجاوزها قليلًا؛ تجاوز قادم.'),
            reportText('الالتزامات تتجاوز الموازنة المتبقية؛ التجاوز مؤكد.'),
          ],
          act: reportText('إيقاف أوامر الشراء الجديدة على البنود المتجاوزة دون موافقة مدير القطاع.'),
        }),
        K({
          name: reportText('انحراف أسعار الشراء'),
          v: div(f.actCost - f.budCost, f.budCost),
          f: 'pct',
          rule: { dir: 'down', g: 0.03, r: 0.05 },
          formula: reportText('(التكلفة بالأسعار الفعلية − بأسعار الموازنة) ÷ بأسعار الموازنة'),
          what: reportText('أثر ارتفاع الأسعار عن التسعير الأصلي.'),
          m: [
            reportText('الأسعار ضمن الموازنة.'),
            reportText('ارتفاع ملحوظ في الأسعار.'),
            reportText('ارتفاع كبير في الأسعار يقتطع من الهامش.'),
          ],
          act: reportText('عروض أسعار تنافسية، واتفاقيات أسعار سنوية للمواد الرئيسية.'),
        }),
        K({
          name: reportText('تركّز الموردين'),
          v: div(f.top5, f.annPurch),
          f: 'pct',
          rule: { dir: 'down', g: 0.5, r: 0.6 },
          formula: reportText('مشتريات أكبر 5 موردين ÷ إجمالي المشتريات'),
          what: reportText('الاعتماد على عدد محدود من الموردين.'),
          m: [
            reportText('مصادر التوريد متنوعة.'),
            reportText('اعتماد متوسط على كبار الموردين.'),
            reportText('اعتماد عالٍ؛ تعثر مورد واحد يوقف أكثر من مشروع.'),
          ],
          act: reportText('اعتماد مورد بديل لكل مادة رئيسية.'),
        }),
        K({
          name: reportText('أرصدة أكثر من 90 يومًا'),
          v: div(ag[ag.length - 1] || 0, AP),
          f: 'pct',
          rule: { dir: 'down', g: 0.15, r: 0.3 },
          formula: reportText('أرصدة أكثر من 90 يومًا ÷ إجمالي الذمم الدائنة'),
          what: reportText('الديون القديمة للموردين.'),
          m: [
            reportText('نسبة منخفضة.'),
            reportText('نسبة ملحوظة.'),
            reportText('جزء كبير من الذمم قديم؛ غالبًا مرتبط بنزاعات أو عجز سيولة.'),
          ],
          act: reportText('مطابقة كشوف حساب الموردين القدامى وتسوية النزاعات.'),
        }),
      ];
      const trs = t.aging.map((r) => [r.b, full(r.v), pct(div(r.v, AP))]);
      trs.push({ total: 1, c: [reportText('الإجمالي'), full(AP), pct(1)] });
      const notes = [];
      if (Math.abs(AP - f.ap) > 1)
        notes.push(
          reportText`تنبيه مطابقة: مجموع الأعمار ${moneyTxt(AP)} لا يساوي رصيد الذمم الدائنة ${moneyTxt(f.ap)}.`,
        );
      notes.push(
        reportText('أولوية الدفع الأسبوعية: (1) موردون حرجون يهددون بالإيقاف، (2) مقاولو باطن على المسار الحرج، (3) مستحقات مجدولة، (4) القابل للتأجيل.'),
      );
      return {
        kpis: k,
        tables: [{ t: reportText('أعمار الذمم الدائنة'), head: [reportText('الفئة'), reportText('الرصيد (ر.س)'), reportText('النسبة')], rows: trs }],
        charts: [
          {
            type: 'bar',
            t: reportText('أعمار الذمم الدائنة'),
            s: reportText('الأرصدة القديمة أكثر عرضة لإيقاف التوريد.'),
            labels: t.aging.map((r) => r.b),
            sets: [{ label: reportText('الرصيد'), data: ag, colors: ['--ok', '--warn', '--warn', '--bad'] }],
          },
        ],
        notes,
      };
    },
  },
  /* 8 ---------------------------------------------------------- */
  {
    id: 'seg',
    name: reportText('الربحية حسب القطاع والمصاريف العمومية'),
    purpose: reportText('أي قطاع يصنع الربح وأيهما يستهلكه، مع فصل هامش المشروع عن عبء الإدارة.'),
    groups: [
      {
        t: reportText('المصاريف المشتركة والتوزيع'),
        f: [
          P('shared', reportText('مصاريف عمومية مشتركة غير موزعة'), 3900000),
          P('basis', reportText('أساس توزيع المصاريف المشتركة'), 'الإيراد', '', ['الإيراد', 'التكلفة المباشرة']),
          P('months', reportText('عدد أشهر الفترة'), 3, reportText('شهر')),
        ],
      },
      {
        t: reportText('بنود EBITDA والعمالة'),
        f: [
          P('da', reportText('الاستهلاك والإطفاء المضمّن في المصاريف'), 1200000),
          P('int', reportText('الفوائد المضمّنة في المصاريف'), 1600000),
          P('zakat', reportText('الزكاة والضرائب المضمّنة'), 0),
          P('heads', reportText('إجمالي عدد الموظفين'), 620, reportText('عدد')),
          P('indirect', reportText('عدد الموظفين غير المباشرين (إداريين)'), 95, reportText('عدد')),
        ],
      },
    ],
    tables: [
      {
        k: 's',
        t: reportText('القطاعات'),
        cols: [
          { k: 'name', l: reportText('القطاع'), t: 'text' },
          { k: 'rev', l: reportText('الإيراد'), t: 'num' },
          { k: 'dc', l: reportText('التكاليف المباشرة'), t: 'num' },
          { k: 'oh', l: reportText('مصاريف عمومية خاصة بالقطاع'), t: 'num' },
        ],
        d: [
          [reportText('المشاريع الرئيسية (تشغيل، معالجة، كهرباء)'), 13640000, 12300000, 900000],
          [reportText('المشاريع البيئية (مختبرات، توريد)'), 10100000, 6780000, 1100000],
          [reportText('الصيانة وبيع الكيماويات'), 8000, 0, 0],
        ],
      },
    ],
    compute(f, t) {
      const s = t.s,
        R = sum(s.map((x) => x.rev)),
        DC = sum(s.map((x) => x.dc)),
        SOH = sum(s.map((x) => x.oh)),
        OH = SOH + f.shared;
      const baseTot = f.basis === 'التكلفة المباشرة' ? DC : R;
      const rs = s.map((x) => {
        const gp = x.rev - x.dc,
          con = gp - x.oh,
          al = f.shared * div(f.basis === 'التكلفة المباشرة' ? x.dc : x.rev, baseTot) || 0,
          net = con - al;
        return { ...x, gp, con, al, net };
      });
      const NET = R - DC - OH,
        gm = div(R - DC, R),
        be = gm > 0 ? div(OH, gm) : NaN,
        ebitda = NET + f.da + f.int + f.zakat,
        negC = rs.filter((x) => x.con < 0);
      const k = [
        K({
          name: reportText('هامش الربح الإجمالي للشركة'),
          v: gm,
          f: 'pct',
          rule: { dir: 'up', g: 0.15, r: 0.08 },
          formula: reportText('(الإيراد − التكاليف المباشرة) ÷ الإيراد'),
          what: reportText('ربحية المشاريع قبل المصاريف العمومية.'),
          m: [reportText('هامش صحي.'), reportText('هامش رقيق.'), reportText('هامش ضعيف لا يغطي المصاريف العمومية.')],
          act: reportText('مراجعة تسعير وتكاليف القطاع الأضعف هامشًا.'),
        }),
        K({
          name: reportText('صافي الربح وهامشه'),
          v: NET,
          f: 'money',
          rule: { dir: 'up', g: 0.05, r: 0, on: div(NET, R) },
          tgt: reportText('سليم عند هامش صافٍ 5% فأكثر'),
          formula: reportText('الإيراد − التكاليف المباشرة − كل المصاريف العمومية'),
          what: reportText('النتيجة النهائية للشركة.'),
          m: [
            reportText`هامش صافٍ ${pct(div(NET, R))}.`,
            reportText`ربح محدود بهامش ${pct(div(NET, R))}.`,
            reportText`خسارة بهامش ${pct(div(NET, R))}.`,
          ],
          act: reportText('قرار لكل قطاع خاسر: تحسين أو إعادة تسعير أو تقليص.'),
        }),
        K({
          name: reportText('المصاريف العمومية إلى الإيراد'),
          v: div(OH, R),
          f: 'pct',
          rule: { dir: 'down', g: 0.12, r: 0.15 },
          formula: reportText('(مصاريف القطاعات + المشتركة) ÷ الإيراد'),
          what: reportText('عبء الهيكل الإداري.'),
          m: [reportText('الهيكل متناسب.'), reportText('الهيكل ثقيل نسبيًا.'), reportText('الهيكل الإداري أكبر من حجم النشاط.')],
          act: reportText('هدف خفض بالريال لكل إدارة، ومراجعة الوظائف غير المباشرة.'),
        }),
        K({
          name: reportText('إيراد التعادل'),
          v: be,
          f: 'money',
          rule: { dir: 'up', g: 1.15, r: 1, on: div(R, be) },
          tgt: reportText('سليم إذا تجاوز الإيراد الفعلي التعادل بـ 15%'),
          formula: reportText('إجمالي المصاريف العمومية ÷ هامش الربح الإجمالي %'),
          what: reportText('الإيراد اللازم لتغطية كل المصاريف.'),
          m: [
            reportText('الإيراد أعلى من التعادل بهامش أمان.'),
            reportText('الإيراد قريب من التعادل.'),
            reportText`الإيراد أقل من التعادل بنحو ${moneyTxt(be - R)}.`,
          ],
          act: reportText('رفع الإيراد أو الهامش، أو خفض المصاريف العمومية.'),
        }),
        K({
          name: reportText('هامش EBITDA'),
          v: div(ebitda, R),
          f: 'pct',
          rule: { dir: 'up', g: 0.1, r: 0.05 },
          formula: reportText('(صافي الربح + الفوائد + الزكاة والضرائب + الاستهلاك) ÷ الإيراد'),
          what: reportText('الربحية التشغيلية قبل التمويل والاستهلاك؛ الأساس الذي تقيّم به البنوك الشركة.'),
          m: [
            reportText('ربحية تشغيلية جيدة.'),
            reportText('ربحية تشغيلية متوسطة.'),
            reportText('ربحية تشغيلية ضعيفة تحد من قدرة الاقتراض.'),
          ],
          act: reportText('تحسين الهامش التشغيلي قبل طلب تمويلات جديدة.'),
        }),
        K({
          name: reportText('قطاعات سالبة المساهمة'),
          v: negC.length,
          f: 'count',
          rule: { dir: 'down', g: 0, r: 0 },
          formula: reportText('عدد القطاعات التي لا يغطي هامشها مصاريفها الخاصة'),
          what: reportText('قطاعات تخسر حتى قبل تحميلها أي مصاريف مشتركة.'),
          m: [
            reportText('كل القطاعات تساهم إيجابيًا.'),
            '—',
            reportText`القطاع (${negC.map((x) => x.name).join('، ')}) لا يغطي حتى مصاريفه الخاصة؛ يحتاج قرارًا استراتيجيًا.`,
          ],
          act: reportText('خطة تصحيح بمدة محددة للقطاع، أو إعادة هيكلته.'),
        }),
        K({
          name: reportText('الإيراد السنوي لكل موظف'),
          v: div((R * 12) / f.months, f.heads),
          f: 'money',
          formula: reportText('(إيراد الفترة × 12 ÷ عدد الأشهر) ÷ عدد الموظفين'),
          what: reportText('إنتاجية الموظف بالإيراد.'),
          m: reportText('قارنه بالسنة السابقة وبين القطاعات؛ الانخفاض يعني عمالة زائدة أو مشاريع متوقفة.'),
        }),
        K({
          name: reportText('نسبة الموظفين غير المباشرين'),
          v: div(f.indirect, f.heads),
          f: 'pct',
          rule: { dir: 'down', g: 0.15, r: 0.2 },
          formula: reportText('الإداريون ÷ إجمالي الموظفين'),
          what: reportText('حجم الجهاز الإداري.'),
          m: [reportText('نسبة متوازنة.'), reportText('نسبة مرتفعة.'), reportText('الجهاز الإداري كبير.')],
          act: reportText('مراجعة الهيكل التنظيمي.'),
        }),
      ];
      const trs = rs.map((x) => [
        x.name,
        full(x.rev),
        full(x.dc),
        full(x.gp),
        pct(div(x.gp, x.rev)),
        full(x.oh),
        { v: full(x.con), neg: x.con < 0 },
        full(x.al),
        { v: full(x.net), neg: x.net < 0 },
        pct(div(x.net, x.rev)),
      ]);
      trs.push({
        total: 1,
        c: [
          reportText('الإجمالي'),
          full(R),
          full(DC),
          full(R - DC),
          pct(gm),
          full(SOH),
          full(R - DC - SOH),
          full(f.shared),
          full(NET),
          pct(div(NET, R)),
        ],
      });
      return {
        kpis: k,
        tables: [
          {
            t: reportText('قائمة دخل القطاعات'),
            head: [
              reportText('القطاع'),
              reportText('الإيراد'),
              reportText('التكاليف المباشرة'),
              reportText('مجمل الربح'),
              reportText('الهامش'),
              reportText('مصاريف القطاع'),
              reportText('المساهمة'),
              reportText('المشتركة الموزعة'),
              reportText('صافي الربح'),
              reportText('الهامش الصافي'),
            ],
            rows: trs,
          },
        ],
        charts: [
          {
            type: 'bar',
            t: reportText('الإيراد والمساهمة وصافي الربح لكل قطاع'),
            s: reportText('المساهمة مسؤولية القطاع، وصافي الربح بعد تحميل المصاريف المشتركة.'),
            labels: rs.map((x) => x.name.split(' (')[0]),
            sets: [
              { label: reportText('الإيراد'), data: rs.map((x) => x.rev), color: '--steel' },
              { label: reportText('المساهمة'), data: rs.map((x) => x.con), color: '--amber' },
              { label: reportText('صافي الربح'), data: rs.map((x) => x.net), color: '--bad' },
            ],
          },
        ],
        notes: [
          reportText`المصاريف المشتركة موزعة على أساس ${f.basis}. لا تغيّر الأساس خلال السنة حتى تبقى المقارنة صحيحة.`,
        ],
      };
    },
  },
  /* 9 ---------------------------------------------------------- */
  {
    id: 'co',
    name: reportText('أوامر التغيير والمطالبات والمخاطر'),
    purpose: reportText('كل أمر تغيير مرئي بقيمته وعمره حتى يُعتمد أو يُغلق، مع التعرض لغرامات التأخير.'),
    groups: [
      {
        t: reportText('بيانات العقد'),
        f: [
          P('contract', reportText('قيمة العقد الأصلية'), 50000000),
          P('delay', reportText('أيام التأخير المتوقعة'), 75, reportText('يوم')),
          P('ldDay', reportText('غرامة التأخير اليومية'), 25000),
          P('ldCap', reportText('سقف الغرامات من قيمة العقد'), 10, '%'),
        ],
      },
      {
        t: reportText('الاحتياطي والمطالبات'),
        f: [
          P('cont', reportText('احتياطي الطوارئ في الموازنة'), 1200000),
          P('contUsed', reportText('المستخدم من الاحتياطي'), 450000),
          P('claims', reportText('قيمة المطالبات القائمة (تمديد، تكاليف إضافية)'), 3500000),
        ],
      },
    ],
    tables: [
      {
        k: 'cos',
        t: reportText('سجل أوامر التغيير'),
        cols: [
          { k: 'no', l: reportText('الرقم'), t: 'text' },
          { k: 'd', l: reportText('الوصف'), t: 'text' },
          { k: 'sub', l: reportText('القيمة المقدمة'), t: 'num' },
          { k: 'st', l: reportText('الحالة'), t: 'sel', o: ['مقدم', 'قيد التفاوض', 'معتمد', 'مرفوض'] },
          { k: 'app', l: reportText('القيمة المعتمدة'), t: 'num' },
          { k: 'days', l: reportText('أيام الانتظار'), t: 'num' },
          { k: 'ex', l: reportText('نُفّذ؟'), t: 'sel', o: ['نعم', 'لا'] },
          { k: 'cost', l: reportText('التكلفة المصروفة'), t: 'num' },
        ],
        d: [
          ['CO-01', reportText('أعمال حفر إضافية'), 1800000, 'معتمد', 1650000, 0, 'نعم', 1200000],
          ['CO-02', reportText('تعديل خطوط الطرد'), 2400000, 'قيد التفاوض', 0, 95, 'نعم', 1500000],
          ['CO-03', reportText('لوحات كهربائية إضافية'), 900000, 'مقدم', 0, 40, 'لا', 0],
          ['CO-04', reportText('أعمال عزل'), 650000, 'مرفوض', 0, 0, 'نعم', 380000],
          ['CO-05', reportText('توسعة غرفة التحكم'), 1100000, 'معتمد', 1000000, 0, 'نعم', 700000],
        ],
      },
    ],
    compute(f, t) {
      const c = t.cos,
        pend = c.filter((x) => x.st === 'مقدم' || x.st === 'قيد التفاوض'),
        dec = c.filter((x) => x.st === 'معتمد' || x.st === 'مرفوض');
      const pendV = sum(pend.map((x) => x.sub)),
        appV = sum(c.filter((x) => x.st === 'معتمد').map((x) => x.app));
      const unapp = sum(c.filter((x) => x.ex === 'نعم' && x.st !== 'معتمد').map((x) => x.cost)),
        ld = Math.min(f.delay * f.ldDay, (f.contract * f.ldCap) / 100);
      const k = [
        K({
          name: reportText('أوامر التغيير المعلقة إلى قيمة العقد'),
          v: div(pendV, f.contract),
          f: 'pct',
          rule: { dir: 'down', g: 0.03, r: 0.05 },
          formula: reportText('قيمة الأوامر المقدمة وقيد التفاوض ÷ قيمة العقد'),
          what: reportText('حجم الأعمال الإضافية التي لم يُتفق على قيمتها بعد.'),
          m: [
            reportText('المعلق في حدود طبيعية.'),
            reportText('معلق ملحوظ يحتاج متابعة.'),
            reportText`${moneyTxt(pendV)} معلقة؛ إيراد غير مضمون وتكاليف ربما صُرفت بالفعل.`,
          ],
          act: reportText('اجتماعات اعتماد أسبوعية مع العميل والاستشاري حتى إغلاق كل أمر.'),
        }),
        K({
          name: reportText('نسبة الاعتماد بالقيمة'),
          v: div(sum(dec.filter((x) => x.st === 'معتمد').map((x) => x.app)), sum(dec.map((x) => x.sub))),
          f: 'pct',
          rule: { dir: 'up', g: 0.8, r: 0.6 },
          formula: reportText('القيمة المعتمدة ÷ القيمة المقدمة (للأوامر المحسومة فقط)'),
          what: reportText('جودة إعداد وتوثيق أوامر التغيير.'),
          m: [
            reportText('معظم ما نطالب به يُعتمد.'),
            reportText('جزء ملحوظ يُخصم أو يُرفض.'),
            reportText('نسبة رفض عالية؛ ضعف في التوثيق أو مطالبات غير مستندة للعقد.'),
          ],
          act: reportText('قالب موحد لأوامر التغيير مع إشعار مكتوب قبل التنفيذ وتحليل أسعار.'),
        }),
        K({
          name: reportText('نمو قيمة العقد'),
          v: div(appV, f.contract),
          f: 'pct',
          formula: reportText('قيمة الأوامر المعتمدة ÷ العقد الأصلي'),
          what: reportText('حجم الأعمال الإضافية المعتمدة.'),
          m: reportText`العقد زاد بنسبة ${pct(div(appV, f.contract))}؛ النسب العالية تشير لضعف في التصميم أو نطاق غير واضح عند التسعير.`,
        }),
        K({
          name: reportText('متوسط أيام انتظار الاعتماد'),
          v: pend.length ? sum(pend.map((x) => x.days)) / pend.length : 0,
          f: 'days',
          rule: { dir: 'down', g: 60, r: 90 },
          formula: reportText('متوسط أيام الانتظار للأوامر المعلقة'),
          what: reportText('سرعة حسم أوامر التغيير.'),
          m: [reportText('حسم سريع.'), reportText('الحسم بطيء.'), reportText('أوامر معلقة لأكثر من 3 أشهر؛ احتمال تحولها لنزاع.')],
          act: reportText('تصعيد الأوامر الأقدم لمستوى الإدارة لدى العميل.'),
        }),
        K({
          name: reportText('تكلفة أعمال منفذة دون اعتماد'),
          v: unapp,
          f: 'money',
          rule: { dir: 'down', g: 0, r: f.contract * 0.02 },
          tgt: reportText('سليم عند الصفر، وحرج فوق 2% من قيمة العقد'),
          formula: reportText('التكلفة المصروفة على أوامر منفذة غير معتمدة أو مرفوضة'),
          what: reportText('نقد صُرف على أعمال قد لا يُدفع مقابلها.'),
          m: [
            reportText('لا أعمال منفذة دون اعتماد.'),
            reportText('مبالغ محدودة معرضة للخطر.'),
            reportText('مبالغ كبيرة صُرفت دون غطاء تعاقدي؛ لا تُثبت كإيراد إلا إذا كان الاعتماد مرجحًا جدًا.'),
          ],
          act: reportText('منع تنفيذ أي أمر تغيير دون موافقة كتابية على الأقل من حيث المبدأ.'),
        }),
        K({
          name: reportText('التعرض لغرامات التأخير'),
          v: ld,
          f: 'money',
          rule: { dir: 'down', g: 0, r: f.contract * 0.02 },
          tgt: reportText('سليم عند الصفر، وحرج فوق 2% من قيمة العقد'),
          formula: reportText('أقل من (أيام التأخير × الغرامة اليومية) أو (السقف × قيمة العقد)'),
          what: reportText('الغرامة المحتملة إذا لم يُمنح تمديد زمني.'),
          m: [
            reportText('لا تعرض لغرامات.'),
            reportText('تعرض محدود.'),
            reportText`تعرض بنحو ${moneyTxt(ld)}${ld >= (f.contract * f.ldCap) / 100 ? reportText(' (وصل للسقف)') : ''}؛ يجب احتساب مخصص إذا كان التطبيق محتملًا.`,
          ],
          act: reportText('إعداد مطالبة تمديد زمني موثقة بأسباب التأخير من جهة العميل.'),
        }),
        K({
          name: reportText('المتبقي من احتياطي الطوارئ'),
          v: f.cont - f.contUsed,
          f: 'money',
          rule: { dir: 'up', g: 0.3, r: 0.1, on: div(f.cont - f.contUsed, f.cont) },
          tgt: reportText('سليم إذا بقي 30% فأكثر من الاحتياطي'),
          formula: reportText('الاحتياطي − المستخدم'),
          what: reportText('ما تبقى لمواجهة المخاطر غير المتوقعة.'),
          m: [
            reportText('احتياطي كافٍ.'),
            reportText('الاحتياطي يتناقص.'),
            reportText('الاحتياطي شبه مستنفد؛ أي مفاجأة ستذهب مباشرة إلى الخسارة.'),
          ],
          act: reportText('إعادة تقييم المخاطر المفتوحة مقابل الاحتياطي المتبقي.'),
        }),
        K({
          name: reportText('المطالبات القائمة'),
          v: f.claims,
          f: 'money',
          formula: reportText('قيمة المطالبات المقدمة غير المحسومة'),
          what: reportText('أصل محتمل لا يُثبت إيرادًا حتى يُحسم.'),
          m: reportText('تابع كل مطالبة بمرحلتها وتاريخ الجلسة التالية؛ لا تعتمد عليها في التوقع النقدي الأساسي.'),
        }),
      ];
      const byS = ['مقدم', 'قيد التفاوض', 'معتمد', 'مرفوض'].map((s) =>
        sum(c.filter((x) => x.st === s).map((x) => (s === 'معتمد' ? x.app : x.sub))),
      );
      const trs = c.map((x) => [
        x.no,
        x.d,
        full(x.sub),
        x.st,
        full(x.app),
        N(x.days),
        x.ex,
        full(x.cost),
      ]);
      return {
        kpis: k,
        tables: [
          {
            t: reportText('سجل أوامر التغيير'),
            head: [reportText('الرقم'), reportText('الوصف'), reportText('المقدم'), reportText('الحالة'), reportText('المعتمد'), reportText('أيام الانتظار'), reportText('نُفّذ'), reportText('التكلفة')],
            rows: trs,
          },
        ],
        charts: [
          {
            type: 'doughnut',
            t: reportText('أوامر التغيير حسب الحالة (بالقيمة)'),
            s: reportText('المقدم وقيد التفاوض هما الإيراد غير المضمون بعد.'),
            labels: [reportText('مقدم'), reportText('قيد التفاوض'), reportText('معتمد'), reportText('مرفوض')],
            data: byS,
            colors: ['--info', '--warn', '--ok', '--bad'],
          },
        ],
        notes: [reportText('سقف غرامات التأخير في العقود الحكومية غالبًا 10% من قيمة العقد؛ راجع النص في كل عقد.')],
      };
    },
  },
  /* 10 ---------------------------------------------------------- */
  {
    id: 'res',
    name: reportText('العمالة والمعدات والمخزون'),
    purpose: reportText('هدر الموارد يظهر في التقرير المالي متأخرًا؛ هنا يُرصد من مصدره أسبوعيًا.'),
    groups: [
      {
        t: reportText('العمالة'),
        f: [
          P('labAct', reportText('تكلفة العمالة الفعلية'), 5400000),
          P('labBud', reportText('موازنة العمالة للأعمال المنجزة'), 4900000),
          P('qty', reportText('الكمية المنجزة'), 14500, reportText('وحدة')),
          P('chg', reportText('ساعات العمل المحملة على المشاريع'), 78000, reportText('ساعة')),
          P('avail', reportText('الساعات المتاحة'), 92000, reportText('ساعة')),
          P('priced', reportText('الإنتاجية المسعّرة في العطاء'), 0.18, reportText('وحدة/ساعة')),
          P('ot', reportText('ساعات العمل الإضافي'), 9800, reportText('ساعة')),
          P('normal', reportText('ساعات العمل العادية'), 86000, reportText('ساعة')),
          P('idle', reportText('عمال بلا مشروع'), 14, reportText('عدد')),
          P('idleDays', reportText('متوسط أيام عدم التوزيع'), 18, reportText('يوم')),
          P('dayCost', reportText('التكلفة اليومية الشاملة للعامل'), 210),
        ],
      },
      {
        t: reportText('المعدات'),
        f: [
          P('op', reportText('ساعات تشغيل المعدات'), 15600, reportText('ساعة')),
          P('eqAvail', reportText('الساعات المتاحة للمعدات'), 24000, reportText('ساعة')),
          P('down', reportText('ساعات التعطل'), 1450, reportText('ساعة')),
          P('planned', reportText('الساعات المخططة'), 20000, reportText('ساعة')),
          P('eqCost', reportText('تكلفة المعدات (استهلاك، صيانة، وقود، تأمين)'), 3900000),
          P('rent', reportText('تكلفة الإيجار السنوية للمعدات المستأجرة'), 1800000),
          P('own', reportText('تكلفة التملك السنوية لنفس المعدات'), 2400000),
        ],
      },
      {
        t: reportText('المخزون والمواد'),
        f: [
          P('issued', reportText('تكلفة المواد المصروفة سنويًا'), 9500000),
          P('avgInv', reportText('متوسط قيمة المخزون'), 1737000),
          P('slow', reportText('مخزون بلا حركة أكثر من 180 يومًا'), 210000),
          P('inv', reportText('قيمة المخزون الحالية'), 1737000),
          P('issQ', reportText('الكمية المصروفة لبند رئيسي'), 10450, reportText('وحدة')),
          P('boqQ', reportText('الكمية حسب جدول الكميات'), 10000, reportText('وحدة')),
          P('waste', reportText('نسبة الهدر المسعّرة'), 3, '%'),
          P('cntVar', reportText('فروقات الجرد'), 26000),
          P('expiring', reportText('مواد كيميائية تنتهي صلاحيتها خلال 90 يومًا'), 45000),
        ],
      },
    ],
    compute(f) {
      const prod = div(f.qty, f.chg),
        wst = div(f.issQ - f.boqQ, f.boqQ),
        idleCost = f.idle * f.idleDays * f.dayCost;
      const k = [
        K({
          name: reportText('تكلفة العمالة مقابل الموازنة'),
          v: div(f.labAct, f.labBud),
          f: 'x',
          rule: { dir: 'down', g: 1, r: 1.05 },
          formula: reportText('تكلفة العمالة الفعلية ÷ موازنة العمالة للأعمال المنجزة'),
          what: reportText('هل تكلفة العمالة متناسبة مع ما أُنجز.'),
          m: [reportText('العمالة ضمن الموازنة.'), reportText('تجاوز محدود.'), reportText('تجاوز واضح في تكلفة العمالة.')],
          act: reportText('مراجعة توزيع العمالة والإنتاجية لكل فرقة.'),
        }),
        K({
          name: reportText('الإنتاجية'),
          v: prod,
          f: 'rate',
          rule: { dir: 'up', g: 1, r: 0.9, on: div(prod, f.priced) },
          tgt: reportText`سليم عند الإنتاجية المسعّرة (${f.priced}) فأكثر`,
          formula: reportText('الكمية المنجزة ÷ ساعات العمل'),
          what: reportText('كم ننجز في الساعة مقارنة بما سعّرناه.'),
          m: [
            reportText('الإنتاجية مساوية أو أعلى من التسعير.'),
            reportText('الإنتاجية أقل قليلًا من التسعير.'),
            reportText('الإنتاجية أقل بكثير من التسعير؛ كل ساعة تكلف أكثر مما سُعّرت.'),
          ],
          act: reportText('دراسة أسباب انخفاض الإنتاجية: انتظار مواد، معدات، إشراف.'),
        }),
        K({
          name: reportText('نسبة العمل الإضافي'),
          v: div(f.ot, f.normal),
          f: 'pct',
          rule: { dir: 'down', g: 0.1, r: 0.15 },
          formula: reportText('ساعات العمل الإضافي ÷ الساعات العادية'),
          what: reportText('الاعتماد على الإضافي الأعلى تكلفة.'),
          m: [
            reportText('إضافي في حدود طبيعية.'),
            reportText('إضافي مرتفع نسبيًا.'),
            reportText('إضافي مرتفع جدًا؛ تأخير يُعوَّض بتكلفة أعلى أو تخطيط ضعيف.'),
          ],
          act: reportText('ضبط الإضافي بموافقة مسبقة وربطه بأنشطة المسار الحرج.'),
        }),
        K({
          name: reportText('نسبة استغلال العمالة'),
          v: div(f.chg, f.avail),
          f: 'pct',
          rule: { dir: 'up', g: 0.85, r: 0.75 },
          formula: reportText('الساعات المحملة على المشاريع ÷ الساعات المتاحة'),
          what: reportText('كم من وقت العمالة مدفوع ومنتج على المشاريع.'),
          m: [reportText('استغلال جيد.'), reportText('وقت ضائع ملحوظ.'), reportText('جزء كبير من العمالة غير مستغل.')],
          act: reportText('نقل العمالة الفائضة بين المشاريع أو تقليصها.'),
        }),
        K({
          name: reportText('تكلفة العمالة غير الموزعة'),
          v: idleCost,
          f: 'money',
          rule: { dir: 'down', g: 0, r: 50000 },
          tgt: reportText('سليم عند الصفر'),
          formula: reportText('عدد العمال بلا مشروع × أيام عدم التوزيع × التكلفة اليومية'),
          what: reportText('تكلفة مدفوعة دون إنتاج.'),
          m: [reportText('لا هدر.'), reportText('هدر محدود.'), reportText('هدر مباشر في تكلفة العمالة.')],
          act: reportText('توزيع فوري أو إنهاء العقود المؤقتة.'),
        }),
        K({
          name: reportText('نسبة استغلال المعدات'),
          v: div(f.op, f.eqAvail),
          f: 'pct',
          rule: { dir: 'up', g: 0.75, r: 0.5 },
          formula: reportText('ساعات التشغيل ÷ الساعات المتاحة'),
          what: reportText('هل المعدات المملوكة تعمل بما يكفي لتبرير تكلفتها.'),
          m: [reportText('استغلال جيد.'), reportText('معدات غير مستغلة جزئيًا.'), reportText('معدات خاملة؛ بيعها أو تأجيرها للغير أفضل.')],
          act: reportText('مراجعة كل معدة تحت 50% استغلال.'),
        }),
        K({
          name: reportText('نسبة تعطل المعدات'),
          v: div(f.down, f.planned),
          f: 'pct',
          rule: { dir: 'down', g: 0.05, r: 0.1 },
          formula: reportText('ساعات التعطل ÷ الساعات المخططة'),
          what: reportText('جودة الصيانة الوقائية.'),
          m: [reportText('تعطل منخفض.'), reportText('تعطل ملحوظ.'), reportText('تعطل مرتفع يعطل التنفيذ.')],
          act: reportText('برنامج صيانة وقائية ومتابعة قطع الغيار الحرجة.'),
        }),
        K({
          name: reportText('تكلفة ساعة تشغيل المعدات'),
          v: div(f.eqCost, f.op),
          f: 'sarhr',
          formula: reportText('التكلفة الإجمالية للمعدات ÷ ساعات التشغيل'),
          what: reportText('التكلفة الحقيقية لساعة المعدة.'),
          m: reportText('قارنها بسعر الإيجار السوقي للساعة؛ إذا كانت أعلى فالتأجير أوفر.'),
        }),
        K({
          name: reportText('الإيجار مقابل التملك'),
          v: div(f.rent, f.own),
          f: 'x',
          rule: { dir: 'down', g: 0.6, r: 0.8 },
          formula: reportText('تكلفة الإيجار السنوية ÷ تكلفة التملك السنوية'),
          what: reportText('هل الأوفر الاستئجار أم الشراء.'),
          m: [
            reportText('الاستئجار أوفر حاليًا.'),
            reportText('الإيجار يقترب من تكلفة التملك؛ ادرس الشراء.'),
            reportText('الإيجار مكلف؛ الشراء أوفر إذا كان الاستخدام مستمرًا.'),
          ],
          act: reportText('دراسة جدوى شراء المعدات الأكثر استئجارًا.'),
        }),
        K({
          name: reportText('معدل دوران المخزون'),
          v: div(f.issued, f.avgInv),
          f: 'times',
          rule: { dir: 'up', g: 6, r: 4 },
          formula: reportText('تكلفة المواد المصروفة ÷ متوسط المخزون'),
          what: reportText('سرعة تحويل المخزون إلى أعمال منفذة.'),
          m: [reportText('مخزون سريع الدوران.'), reportText('دوران متوسط.'), reportText('نقد محبوس في المخزون.')],
          act: reportText('خفض مستويات إعادة الطلب للمواد بطيئة الحركة.'),
        }),
        K({
          name: reportText('المخزون الراكد'),
          v: div(f.slow, f.inv),
          f: 'pct',
          rule: { dir: 'down', g: 0.05, r: 0.1 },
          formula: reportText('مخزون بلا حركة أكثر من 180 يومًا ÷ إجمالي المخزون'),
          what: reportText('مواد مشتراة دون حاجة فعلية.'),
          m: [reportText('نسبة منخفضة.'), reportText('نسبة ملحوظة.'), reportText('نسبة عالية؛ خطر تلف أو تقادم.')],
          act: reportText('نقل المواد للمشاريع الأخرى أو بيعها.'),
        }),
        K({
          name: reportText('نسبة الهدر في المواد'),
          v: wst,
          f: 'pct',
          rule: { dir: 'down', g: f.waste / 100, r: (f.waste / 100) * 1.5 },
          formula: reportText('(الكمية المصروفة − كمية جدول الكميات) ÷ كمية جدول الكميات'),
          what: reportText('المواد المهدرة مقارنة بما سُعّر.'),
          m: [reportText('الهدر ضمن المسعّر.'), reportText('الهدر أعلى من المسعّر.'), reportText('هدر كبير يقتطع من الهامش أو يشير لتسرب.')],
          act: reportText('مطابقة صرف المواد مع الكميات المنفذة أسبوعيًا.'),
        }),
        K({
          name: reportText('فروقات الجرد'),
          v: div(f.cntVar, f.inv),
          f: 'pct',
          rule: { dir: 'down', g: 0.01, r: 0.02 },
          formula: reportText('فروقات الجرد ÷ قيمة المخزون'),
          what: reportText('دقة سجلات المستودع وضبطه.'),
          m: [reportText('سجلات دقيقة.'), reportText('فروقات تحتاج تحقيقًا.'), reportText('فروقات كبيرة؛ ضعف رقابة على المستودع.')],
          act: reportText('جرد مفاجئ ومراجعة صلاحيات الصرف.'),
        }),
        K({
          name: reportText('مواد قريبة من انتهاء الصلاحية'),
          v: f.expiring,
          f: 'money',
          rule: { dir: 'down', g: 0, r: Infinity },
          formula: reportText('قيمة المواد التي تنتهي صلاحيتها خلال 90 يومًا'),
          what: reportText('خسارة محتملة في مخزون الكيماويات ومستلزمات المختبرات.'),
          m: [reportText('لا مواد قريبة الانتهاء.'), reportText('استخدمها أولًا أو اطلب استبدالها من المورد.'), '—'],
          act: reportText('أولوية صرف للمواد الأقرب انتهاءً.'),
        }),
      ];
      return {
        kpis: k,
        tables: [],
        charts: [
          {
            type: 'hbar',
            t: reportText('مؤشرات الاستغلال'),
            s: reportText('الاستغلال كلما ارتفع أفضل، والإضافي والتعطل كلما انخفضا أفضل.'),
            labels: [
              reportText('استغلال العمالة'),
              reportText('استغلال المعدات'),
              reportText('العمل الإضافي'),
              reportText('تعطل المعدات'),
              reportText('المخزون الراكد'),
            ],
            pctAxis: true,
            sets: [
              {
                label: '%',
                data: [
                  div(f.chg, f.avail),
                  div(f.op, f.eqAvail),
                  div(f.ot, f.normal),
                  div(f.down, f.planned),
                  div(f.slow, f.inv),
                ].map((x) => x * 100),
                colors: ['--steel', '--steel', '--warn', '--warn', '--bad'],
              },
            ],
          },
        ],
      };
    },
  },
  /* 11 dashboard ---------------------------------------------------- */
  {
    id: 'dash',
    name: reportText('لوحة الإنذار المبكر'),
    purpose:
      reportText('تجمع حالة كل المؤشرات من التقارير العشرة في صفحة واحدة، وتعرض المؤشرات الحرجة والإجراءات المطلوبة.'),
    dash: true,
  },
];
let REPORTS = createReports();

/* ===================== state ===================== */
const KEY = 'wsh-fin-reports-v1';
let S = {};
try {
  S = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
} catch (e) {
  S = {};
}
let editsAllowed = false;
function save() {
  if (!editsAllowed) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    return true;
  } catch (e) {
    return false;
  }
}
function defaults(r) {
  const f = {};
  (r.groups || []).forEach((g) => g.f.forEach((x) => (f[x.k] = x.d)));
  const t = {};
  (r.tables || []).forEach(
    (tb) => (t[tb.k] = tb.d.map((row) => Object.fromEntries(tb.cols.map((c, i) => [c.k, row[i]])))),
  );
  return { f, t };
}
function getData(r) {
  if (!S[r.id] || !S[r.id].f) S[r.id] = defaults(r);
  return S[r.id];
}
function parsed(r) {
  const d = getData(r),
    f = {},
    t = {};
  (r.groups || []).forEach((g) =>
    g.f.forEach((x) => {
      const v = d.f[x.k];
      f[x.k] = x.auto && LD ? x.auto(LD) : x.u === 'نص' || x.o ? (v ?? x.d) : n(v);
    }),
  );
  (r.tables || []).forEach((tb) => {
    t[tb.k] = (tb.auto && LD ? tb.auto(LD) : d.t[tb.k] || []).map((row) => {
      const o = {};
      tb.cols.forEach((c) => (o[c.k] = c.t === 'num' ? n(row[c.k]) : (row[c.k] ?? '')));
      return o;
    });
  });
  return { f, t };
}
function run(r) {
  try {
    const p = parsed(r);
    return r.compute(p.f, p.t);
  } catch (e) {
    console.error(e);
    return { kpis: [], tables: [], charts: [], error: String(e) };
  }
}
function counts(kpis) {
  const c = { ok: 0, warn: 0, bad: 0, info: 0, na: 0 };
  kpis.forEach((k) => c[k.st]++);
  return c;
}
function overall(c) {
  return c.bad > 0 ? 'bad' : c.warn > 0 ? 'warn' : 'ok';
}

/* ===================== rendering ===================== */
let current = null,
  charts = [];
let meta = S._meta;
const $ = (s) => root.querySelector(s);

function buildNav() {
  $('#nav').innerHTML = REPORTS.map(
    (r) =>
      `<li class="${r.dash ? 'dash' : ''}"><button type="button" data-id="${r.id}" ${r.id === current ? 'aria-current="true"' : ''}><span>${r.name}</span><i class="dot" id="dot-${r.id}"></i></button></li>`,
  ).join('');
  $('#nav')
    .querySelectorAll('button')
    .forEach((b) => b.addEventListener('click', () => open(b.dataset.id, true)));
  refreshDots();
}
function refreshDots() {
  let all = { ok: 0, warn: 0, bad: 0 };
  REPORTS.filter((r) => !r.dash).forEach((r) => {
    const c = counts(run(r).kpis);
    const o = overall(c);
    all[o]++;
    const d = root.getElementById('dot-' + r.id);
    if (d) d.className = 'dot ' + (c.bad >= 2 ? 'bad' : c.bad === 1 || c.warn > 0 ? 'warn' : 'ok');
  });
  const dd = root.getElementById('dot-dash');
  if (dd) dd.className = 'dot';
}
function selectOptions(options, selected) {
  return options.map((value) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(reportText(value))}</option>`).join('');
}

function inputField(x, val) {
  const id = 'f-' + x.k;
  if (x.o)
    return `<div class="fld"><label for="${id}">${x.l}</label><div class="inwrap"><select id="${id}" data-f="${x.k}">${selectOptions(x.o, val)}</select></div></div>`;
  if (x.auto && LD)
    return reportText`<div class="fld"><label for="${id}">${x.l}</label><div class="inwrap auto"><input id="${id}" type="text" class="num" readonly value="${fmtIn(x.auto(LD))}"><span class="u">تلقائي</span></div></div>`;
  const isText = x.u === 'نص';
  const shown = isText ? val : fmtIn(val);
  return `<div class="fld"><label for="${id}">${x.l}</label><div class="inwrap"><input id="${id}" data-f="${x.k}" type="text" ${isText ? '' : 'inputmode="decimal" class="num"'} value="${String(shown ?? '').replace(/"/g, '&quot;')}">${!isText && x.u ? `<span class="u">${x.u}</span>` : ''}</div></div>`;
}
function fmtIn(v) {
  if (v === '' || v === null || v === undefined) return '';
  const x = n(v);
  if (!isFinite(x)) return v;
  return Math.abs(x) >= 1000 ? formatNumber(x, { maximumFractionDigits: 2 }) : String(x);
}
function tableInput(tb, rows) {
  const au = !!(tb.auto && LD);
  if (au) {
    const body = rows
      .map(
        (row) =>
          `<tr>${tb.cols.map((c) => (c.t === 'num' ? reportText`<td><div class="inwrap auto"><input class="num" readonly aria-label="${c.l}" value="${fmtIn(row[c.k])}"><span class="u">تلقائي</span></div></td>` : `<td><input readonly aria-label="${c.l}" value="${String(row[c.k] ?? '').replace(/"/g, '&quot;')}"></td>`)).join('')}</tr>`,
      )
      .join('');
    return `<fieldset id="tbl-${tb.k}"><legend>${tb.t}</legend><div class="tblwrap"><table class="in"><thead><tr>${tb.cols.map((c) => `<th>${c.l}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></fieldset>`;
  }
  const head = tb.cols.map((c) => `<th>${c.l}</th>`).join('') + (tb.fixed ? '' : '<th></th>');
  const body = rows
    .map(
      (row, i) =>
        `<tr>${tb.cols
          .map((c) => {
            const v = row[c.k];
            if (c.t === 'sel')
              return `<td><select aria-label="${c.l}" data-t="${tb.k}" data-r="${i}" data-c="${c.k}">${selectOptions(c.o, v)}</select></td>`;
            if (c.t === 'num')
              return `<td><input aria-label="${c.l}" class="num" inputmode="decimal" data-t="${tb.k}" data-r="${i}" data-c="${c.k}" value="${fmtIn(v)}"></td>`;
            return `<td><input aria-label="${c.l}" ${tb.fixed && c === tb.cols[0] ? 'readonly' : ''} data-t="${tb.k}" data-r="${i}" data-c="${c.k}" value="${String(v ?? '').replace(/"/g, '&quot;')}"></td>`;
          })
          .join(
            '',
          )}${tb.fixed ? '' : reportText`<td class="del"><button type="button" class="icon-btn" data-del="${tb.k}" data-r="${i}" aria-label="حذف الصف">×</button></td>`}</tr>`,
    )
    .join('');
  return `<fieldset><legend>${tb.t}</legend><div class="tblwrap"><table class="in ${tb.wide ? 'wide' : ''}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${tb.fixed ? '' : reportText`<button type="button" class="addrow" data-add="${tb.k}">إضافة صف</button>`}</fieldset>`;
}
function readInputs(r) {
  if (!editsAllowed) return;
  const d = getData(r);
  root.querySelectorAll('[data-f]').forEach((el) => {
    d.f[el.dataset.f] = el.value;
  });
  root.querySelectorAll('[data-t]').forEach((el) => {
    const tk = el.dataset.t,
      i = +el.dataset.r;
    if (d.t[tk] && d.t[tk][i]) d.t[tk][i][el.dataset.c] = el.value;
  });
  save();
}

function open(id, scroll) {
  current = id;
  const r = REPORTS.find((x) => x.id === id);
  root
    .querySelectorAll('#nav button')
    .forEach((b) => b.setAttribute('aria-current', b.dataset.id === id ? 'true' : 'false'));
  try {
    localStorage.setItem('wsh-fin-reports-cur', id);
  } catch (e) {}
  const cb = root.querySelector('#nav [aria-current="true"]');
  if (cb && innerWidth < 900) cb.scrollIntoView({ block: 'nearest', inline: 'center' });
  const m = $('#main');
  if (r.dash) {
    m.innerHTML = `<div class="rhead"><h1>${r.name}</h1><p>${r.purpose}</p></div><section class="step" id="outStep"><div id="out"></div></section>`;
    renderDash();
    if (scroll) hostEl.scrollIntoView({ block: 'start' });
    return;
  }
  const d = getData(r);
  const groups = (r.groups || [])
    .map(
      (g) =>
        `<fieldset><legend>${g.t}</legend><div class="fgrid">${g.f.map((x) => inputField(x, d.f[x.k])).join('')}</div></fieldset>`,
    )
    .join('');
  const tables = (r.tables || [])
    .map((tb) => tableInput(tb, tb.auto && LD ? tb.auto(LD) : d.t[tb.k] || []))
    .join('');
  m.innerHTML = reportText`<div class="rhead"><h1>${r.name}</h1><p>${r.purpose}</p></div>
   <section class="step" id="inputStep"><h2><span class="k">١</span>أدخل المعطيات</h2>
    <p class="note">${r.live ? reportText('الجداول الأولى مرتبطة بشاشة الضمانات مباشرة، والحقول اليدوية تحتها تُحفظ في متصفحك.') : reportText('الحقول المعلَّمة «تلقائي» تُقرأ من بيانات اللوحة؛ الباقي قيم مثال، استبدلها بأرقامك. تُحفظ مدخلاتك في هذا المتصفح.')}</p>
    <div class="groups">${r.live ? `<div id="liveBox" class="groups">${liveBoxHtml()}</div>` : ''}${groups}${tables}</div>
    <div class="actions"><button type="button" class="btn primary" id="calc">احسب وأنشئ التقرير</button><button type="button" class="btn" id="print">طباعة التقرير</button><button type="button" class="btn" id="reset">استعادة القيم المثالية</button><span class="saved" id="saved" aria-live="polite"></span></div>
   </section>
   <section class="step" id="outStep"><h2><span class="k">٢</span>التقرير</h2><div id="out"></div></section>`;
  bindInputs(r);
  if (r.live) bindLive(r);
  renderOut(r, false);
  if (scroll) hostEl.scrollIntoView({ block: 'start' });
}
function lockReportInputs(container) {
  if (editsAllowed) return;
  for (const control of container.querySelectorAll('[data-f],[data-t],[data-add],[data-del],[data-g],[data-cap],[data-rate],#reset,#company,#period')) {
    control.disabled = true;
  }
}
function bindInputs(r) {
  const m = $('#main');
  lockReportInputs(m);
  m.querySelectorAll('input.num').forEach((el) =>
    el.addEventListener('blur', () => {
      el.value = fmtIn(el.value);
    }),
  );
  m.querySelectorAll('[data-f],[data-t]').forEach((el) =>
    el.addEventListener('change', () => {
      readInputs(r);
      $('#saved').textContent = reportText('حُفظت المدخلات');
    }),
  );
  m.querySelectorAll('[data-add]').forEach((b) =>
    b.addEventListener('click', () => {
      readInputs(r);
      if (!editsAllowed) return;
      const tb = r.tables.find((x) => x.k === b.dataset.add);
      const row = Object.fromEntries(
        tb.cols.map((c) => [c.k, c.t === 'num' ? 0 : c.t === 'sel' ? c.o[0] : '']),
      );
      getData(r).t[tb.k].push(row);
      save();
      open(r.id, false);
    }),
  );
  m.querySelectorAll('[data-del]').forEach((b) =>
    b.addEventListener('click', () => {
      readInputs(r);
      if (!editsAllowed) return;
      getData(r).t[b.dataset.del].splice(+b.dataset.r, 1);
      save();
      open(r.id, false);
    }),
  );
  $('#calc').addEventListener('click', () => {
    readInputs(r);
    renderOut(r, true);
    refreshDots();
    root
      .getElementById('outStep')
      .scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
  });
  $('#print').addEventListener('click', () => {
    readInputs(r);
    renderOut(r, false);
    setTimeout(() => {
      try {
        window.print();
      } catch (e) {}
    }, 300);
  });
  $('#reset').addEventListener('click', () => {
    if (!editsAllowed) return;
    S[r.id] = defaults(r);
    save();
    open(r.id, false);
    refreshDots();
  });
}
function cell(c) {
  if (c && typeof c === 'object') return `<td class="${c.neg ? 'neg' : ''}">${c.v}</td>`;
  return `<td>${c ?? ''}</td>`;
}
function tableOut(tb) {
  return `<h3 class="sec-title">${tb.t}</h3><div class="outwrap"><table class="out"><thead><tr>${tb.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${tb.rows.map((row) => (row.total ? `<tr class="total">${row.c.map(cell).join('')}</tr>` : `<tr>${row.map(cell).join('')}</tr>`)).join('')}</tbody></table></div>`;
}
function kpiCard(k) {
  return reportText`<article class="kpi ${k.st}"><header><h4>${k.name}</h4>${statusPill(k.st)}</header>
   <div class="val">${fv(k.v, k.f)}</div>${k.tgt ? `<p class="tgt">${k.tgt}</p>` : ''}
   <p class="mean">${meaningOf(k)}</p>
   <details><summary>كيف يُحسب وماذا يعني</summary><dl><dt>ماذا يقيس</dt><dd>${k.what || ''}</dd><dt>المعادلة</dt><dd><span class="formula">${k.formula || ''}</span></dd>${k.act && (k.st === 'warn' || k.st === 'bad') ? reportText`<dt>الإجراء المقترح</dt><dd>${k.act}</dd>` : ''}</dl></details></article>`;
}
function verdict(kpis, noWatch) {
  const c = counts(kpis),
    rated = c.ok + c.warn + c.bad,
    bads = kpis.filter((k) => k.st === 'bad');
  let lead;
  if (!rated) lead = reportText('لا توجد مؤشرات قابلة للتقييم بعد؛ أكمل المدخلات.');
  else if (c.bad === 0 && c.warn === 0) lead = reportText`كل المؤشرات المقيّمة (${rated}) ضمن الحدود السليمة.`;
  else
    lead =
      reportText`من أصل ${rated} مؤشرًا مقيّمًا: ${c.ok} سليم، و${c.warn} تحت المراقبة، و${c.bad} حرج.` +
      (bads.length
        ? reportText` أكثر ما يستدعي التدخل: ${bads
            .slice(0, 2)
            .map((b) => b.name)
            .join(reportText(' و'))}.`
        : '');
  const w = (x) => (rated ? (x / rated) * 100 : 0);
  return reportText`<div class="verdict"><div><p class="lead">${lead}</p>
    <div class="scale" role="img" aria-label="توزيع حالة المؤشرات"><i class="ok" style="width:${w(c.ok)}%"></i><i class="warn" style="width:${w(c.warn)}%"></i><i class="bad" style="width:${w(c.bad)}%"></i></div>
    <div class="scale-key"><span>سليم <b>${N(c.ok)}</b></span><span>تحت المراقبة <b>${N(c.warn)}</b></span><span>حرج <b>${N(c.bad)}</b></span><span>معلوماتي <b>${N(c.info)}</b></span></div></div>
    ${bads.length && !noWatch ? reportText`<div class="watch"><h4>المؤشرات الحرجة</h4><ul>${bads.map((b) => `<li>${b.name}: ${fv(b.v, b.f)}</li>`).join('')}</ul></div>` : ''}</div>`;
}
function sheetHead(title) {
  const today = formatGregorianDate(new Date(), reportLanguage, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  return reportText`<div class="sheet-head"><div><div class="co">${esc(meta.company)}</div><h3>${title}</h3></div><div class="pm"><div>الفترة: <span class="per">${esc(meta.period)}</span></div><div>تاريخ الإعداد: ${today}</div></div></div>`;
}
function esc(s) {
  return String(s || '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
}
function actionsTable(kpis) {
  const list = kpis
    .filter((k) => (k.st === 'bad' || k.st === 'warn') && k.act)
    .sort((a, b) => (a.st === 'bad' ? 0 : 1) - (b.st === 'bad' ? 0 : 1));
  if (!list.length) return '';
  return tableOut({
    t: reportText('الإجراءات المقترحة'),
    head: [reportText('المؤشر'), reportText('الحالة'), reportText('القيمة'), reportText('الإجراء')],
    rows: list.map((k) => [k.name, statusPill(k.st), fv(k.v, k.f), k.act]),
  });
}
function renderOut(r, fresh) {
  const res = run(r);
  if (res.error) {
    $('#out').innerHTML =
      reportText`<div class="empty">تعذر الحساب: تأكد أن كل الخانات الرقمية تحتوي أرقامًا صحيحة.</div>`;
    return;
  }
  const chartsHtml = (res.charts || [])
    .map(
      (c, i) =>
        `<div class="chartbox"><h4>${c.t}</h4><p>${c.s || ''}</p><div class="cv"><canvas id="ch${i}" role="img" aria-label="${c.t}"></canvas></div></div>`,
    )
    .join('');
  $('#out').innerHTML =
    reportText`<div class="sheet ${fresh ? 'fresh' : ''}">${sheetHead(r.name)}${verdict(res.kpis)}
    <h3 class="sec-title">المؤشرات وشرح النتائج</h3><div class="kpis">${res.kpis.map(kpiCard).join('')}</div>
    ${chartsHtml ? reportText`<h3 class="sec-title">الرسوم البيانية</h3><div class="charts">${chartsHtml}</div>` : ''}
    ${(res.tables || []).map(tableOut).join('')}
    ${actionsTable(res.kpis)}
    ${res.notes && res.notes.length ? `<ul class="notes">${res.notes.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}</div>`;
  drawCharts(res.charts || []);
}
function renderDash() {
  const rows = [],
    reds = [],
    lab = [],
    dOk = [],
    dWarn = [],
    dBad = [];
  let all = [];
  REPORTS.filter((r) => !r.dash).forEach((r) => {
    const res = run(r);
    const c = counts(res.kpis);
    all = all.concat(res.kpis);
    const o = c.bad >= 2 ? 'bad' : c.bad === 1 || c.warn > 0 ? 'warn' : 'ok';
    rows.push([
      `<a href="#" data-go="${r.id}">${r.name}</a>`,
      N(c.ok),
      N(c.warn),
      N(c.bad),
      statusPill(o),
    ]);
    lab.push(r.name);
    dOk.push(c.ok);
    dWarn.push(c.warn);
    dBad.push(c.bad);
    res.kpis
      .filter((k) => k.st === 'bad')
      .forEach((k) => reds.push([r.name, k.name, fv(k.v, k.f), k.act || '']));
  });
  $('#out').innerHTML =
    reportText`<div class="sheet fresh">${sheetHead(reportText('لوحة الإنذار المبكر'))}${verdict(all, true)}
    <h3 class="sec-title">حالة التقارير</h3><div class="charts"><div class="chartbox"><h4>عدد المؤشرات حسب الحالة في كل تقرير</h4><p>التقارير ذات الجزء الأحمر الأطول هي أولوية اجتماع الإدارة.</p><div class="cv" style="height:420px"><canvas id="ch0"></canvas></div></div></div>
    ${tableOut({ t: reportText('ملخص التقارير'), head: [reportText('التقرير'), reportText('سليم'), reportText('تحت المراقبة'), reportText('حرج'), reportText('الحالة العامة')], rows })}
    ${reds.length ? tableOut({ t: reportText('كل المؤشرات الحرجة والإجراءات المطلوبة'), head: [reportText('التقرير'), reportText('المؤشر'), reportText('القيمة'), reportText('الإجراء')], rows: reds }) : ''}
    <ul class="notes"><li>الحالة العامة: حرج إذا وُجد مؤشران حرجان أو أكثر، وتحت المراقبة إذا وُجد مؤشر حرج واحد أو مؤشرات صفراء.</li><li>كل مؤشر أحمر يُلزم صاحبه بعرض خطة تصحيح بالأرقام والمواعيد في اجتماع الإدارة التالي.</li></ul></div>`;
  $('#out')
    .querySelectorAll('[data-go]')
    .forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        open(a.dataset.go, true);
      }),
    );
  drawCharts([
    {
      type: 'hbar',
      stacked: true,
      count: true,
      labels: lab,
      sets: [
        { label: reportText('سليم'), data: dOk, color: '--ok' },
        { label: reportText('تحت المراقبة'), data: dWarn, color: '--warn' },
        { label: reportText('حرج'), data: dBad, color: '--bad' },
      ],
    },
  ]);
}

/* ===================== charts ===================== */
function compact(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(1) + reportText(' م');
  if (a >= 1e3) return (v / 1e3).toFixed(0) + reportText(' ألف');
  return String(Math.round(v));
}
function drawCharts(list) {
  charts.forEach((c) => c.destroy());
  charts = [];
  if (typeof Chart === 'undefined') {
    list.forEach((c, i) => {
      const cv = root.getElementById('ch' + i);
      if (cv) cv.parentElement.innerHTML = reportText('<div class="empty">تعذر تحميل مكتبة الرسوم البيانية.</div>');
    });
    return;
  }
  const ink = cssv('--muted'),
    line = cssv('--line');
  Chart.defaults.font.family = cssv('--font') || 'Tahoma';
  Chart.defaults.font.size = Math.round(parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.76);
  Chart.defaults.color = ink;
  const base = (extra = {}) =>
    Object.assign(
      {
        responsive: true,
        maintainAspectRatio: false,
        locale: 'en-US',
        plugins: { legend: { rtl: true, labels: { boxWidth: 12 } }, tooltip: { rtl: true } },
      },
      extra,
    );
  list.forEach((c, i) => {
    const cv = root.getElementById('ch' + i);
    if (!cv) return;
    const col = (v) => cssv(v);
    let cfg;
    const moneyTick = { callback: (v) => compact(v) },
      grid = { color: line };
    if (c.type === 'waterfall') {
      cfg = {
        type: 'bar',
        data: {
          labels: c.labels,
          datasets: [
            {
              label: reportText('ر.س'),
              data: c.bars.map((b) => [b[0], b[1]]),
              backgroundColor: c.bars.map((b) => col(b[2])),
              borderRadius: 2,
            },
          ],
        },
        options: base({
          plugins: {
            legend: { display: false },
            tooltip: {
              rtl: true,
              callbacks: {
                label: (ctx) => {
                  const v = ctx.raw;
                  return moneyTxt(v[1] - v[0]);
                },
              },
            },
          },
          scales: { y: { ticks: moneyTick, grid }, x: { grid: { display: false } } },
        }),
      };
    } else if (c.type === 'doughnut') {
      cfg = {
        type: 'doughnut',
        data: {
          labels: c.labels,
          datasets: [
            {
              data: c.data,
              backgroundColor: c.colors.map(col),
              borderColor: cssv('--surface'),
              borderWidth: 2,
            },
          ],
        },
        options: base({
          cutout: '58%',
          plugins: {
            legend: { position: 'bottom', rtl: true },
            tooltip: {
              rtl: true,
              callbacks: {
                label: (ctx) => {
                  const t = ctx.dataset.data.reduce((a, b) => a + b, 0);
                  return (
                    ctx.label +
                    ': ' +
                    moneyTxt(ctx.raw) +
                    ' (' +
                    (t ? ((ctx.raw / t) * 100).toFixed(1) : 0) +
                    '%)'
                  );
                },
              },
            },
          },
        }),
      };
    } else if (c.type === 'line') {
      cfg = {
        type: 'line',
        data: {
          labels: c.labels,
          datasets: c.sets.map((s) => ({
            label: s.label,
            data: s.data,
            borderColor: col(s.color),
            backgroundColor: col(s.color),
            borderDash: s.dash ? [6, 5] : [],
            pointRadius: s.dash ? 0 : 3,
            tension: 0.25,
            borderWidth: s.dash ? 1.5 : 2.5,
          })),
        },
        options: base({
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { rtl: true, position: 'bottom' },
            tooltip: {
              rtl: true,
              callbacks: { label: (ctx) => ctx.dataset.label + ': ' + moneyTxt(ctx.raw) },
            },
          },
          scales: { y: { ticks: moneyTick, grid }, x: { grid: { display: false } } },
        }),
      };
    } else {
      const h = c.type === 'hbar';
      const ds = c.sets.map((s) => ({
        label: s.label,
        data: s.data,
        backgroundColor: s.colors ? s.colors.map(col) : col(s.color),
        borderRadius: 2,
        maxBarThickness: 46,
      }));
      const valTick = c.pctAxis ? { callback: (v) => v + '%' } : c.count ? { precision: 0 } : moneyTick;
      const vAxis = { ticks: valTick, grid, stacked: !!c.stacked, beginAtZero: true },
        cAxis = { grid: { display: false }, stacked: !!c.stacked, ticks: { autoSkip: false } };
      cfg = {
        type: 'bar',
        data: { labels: c.labels, datasets: ds },
        options: base({
          indexAxis: h ? 'y' : 'x',
          plugins: {
            legend: { display: c.sets.length > 1, rtl: true, position: 'bottom' },
            tooltip: {
              rtl: true,
              callbacks: {
                label: (ctx) => {
                  const v = h ? ctx.parsed.x : ctx.parsed.y;
                  return (
                    (c.sets.length > 1 ? ctx.dataset.label + ': ' : '') +
                    (c.pctAxis ? v.toFixed(1) + '%' : c.count ? v : moneyTxt(v))
                  );
                },
              },
            },
          },
          scales: h
            ? { x: vAxis, y: Object.assign(cAxis, { position: 'right' }) }
            : { y: vAxis, x: cAxis },
        }),
      };
    }
    charts.push(new Chart(cv, cfg));
  });
}

/* ===================== live data from the guarantees screen ===================== */
let LIVE = null,
  LD = null,
  livePending = false,
  lgFilter = 'active',
  lgSearch = '';
function liveData() {
  return LD;
}
function bankRates() {
  return S._rates || (S._rates = {});
}
/* invoices report → report 4 (invoices, collection, receivables aging) */
const AGE_B = [
  '0–30 يومًا',
  '31–60 يومًا',
  '61–90 يومًا',
  '91–180 يومًا',
  '181–365 يومًا',
  'أكثر من 365 يومًا',
  'بدون تاريخ فترة',
];
function invPeriodEnd(p, today) {
  const s = String(p || '');
  let m = [...s.matchAll(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/g)];
  if (m.length) {
    const x = m[m.length - 1];
    const d = new Date(+x[3], +x[2] - 1, +x[1]);
    return isNaN(d) ? null : d;
  }
  m = [...s.matchAll(/(\d{4})-(\d{1,2})-(\d{1,2})/g)];
  if (m.length) {
    const x = m[m.length - 1];
    return new Date(+x[1], +x[2] - 1, +x[3]);
  }
  m = [...s.matchAll(/(\d{1,2})[\/\-](\d{4})/g)];
  if (m.length) {
    const x = m[m.length - 1];
    return new Date(+x[2], +x[1], 0);
  }
  m = [...s.matchAll(/(\d{1,2})[\/\-](\d{1,2})/g)];
  if (m.length) {
    const x = m[m.length - 1];
    let d = new Date(today.getFullYear(), +x[2] - 1, +x[1]);
    if (d > today) d = new Date(today.getFullYear() - 1, +x[2] - 1, +x[1]);
    return isNaN(d) ? null : d;
  }
  return null;
}
function buildInv(ctx) {
  const F = ctx.fn,
    list = ctx.invoices || [],
    today = new Date();
  today.setHours(0, 0, 0, 0);
  const amt = (x) => F.num(x.amount);
  const step = (x) => {
    const st = F.stageInfo ? F.stageInfo(x) : null;
    return st ? st.n : 0;
  };
  const coll = (x) => (F.bucketOf ? F.bucketOf(x) === 'collected' : step(x) === 10);
  const cert = (x) => coll(x) || step(x) >= 4;
  const ar = list.filter((x) => cert(x) && !coll(x));
  const s = (a) => a.reduce((t, x) => t + amt(x), 0);
  const ag = AGE_B.map((b) => ({ b: reportText(b), v: 0 }));
  let rev90 = 0;
  list.forEach((x) => {
    if (!cert(x)) return;
    const d = invPeriodEnd(x.period, today);
    if (d && (today - d) / 864e5 <= 90) rev90 += amt(x);
  });
  ar.forEach((x) => {
    const d = invPeriodEnd(x.period, today);
    if (!d) {
      ag[6].v += amt(x);
      return;
    }
    const a = (today - d) / 864e5;
    ag[a <= 30 ? 0 : a <= 60 ? 1 : a <= 90 ? 2 : a <= 180 ? 3 : a <= 365 ? 4 : 5].v += amt(x);
  });
  const byC = {};
  ar.forEach((x) => {
    const k = (F.entName ? F.entName(x.entity, reportLanguage) : x.entity) || x.project || '—';
    byC[k] = (byC[k] || 0) + amt(x);
  });
  const top = Object.entries(byC).sort((a, b) => b[1] - a[1]);
  return {
    n: list.length,
    submitted: s(list),
    certified: s(list.filter(cert)),
    collected: s(list.filter(coll)),
    ar: s(ar),
    rev90,
    aging: ag,
    top5: top.slice(0, 5).reduce((t, x) => t + x[1], 0),
    clients: top.length,
    nCert: list.filter(cert).length,
    nColl: list.filter(coll).length,
    nAR: ar.length,
  };
}
function buildLive(ctx) {
  const F = ctx.fn,
    ACT = ['active', 'near', 'critical'];
  const r = {},
    c = (k, name) =>
      (r[k] = r[k] || {
        key: k,
        name,
        capName: '',
        cap: 0,
        guar: 0,
        liab: 0,
        cash: 0,
        margin: 0,
        nG: 0,
        nL: 0,
      });
  Object.entries((ctx.meta && ctx.meta.caps) || {}).forEach(([nm, u]) => {
    const d = c(F.bankKey(nm), nm);
    d.cap += F.num(u);
    d.capName = nm;
  });
  (ctx.guarantees || []).forEach((g) => {
    if (F.isFinancing(g.type) || !ACT.includes(F.gStatus(g))) return;
    const u = c(F.bankKey(g.bank), g.bank);
    u.guar += F.num(g.amount);
    u.margin += F.num(g.marginAmount);
    u.nG++;
  });
  let debt = 0,
    nLiab = 0;
  (ctx.liabilities || []).forEach((l) => {
    if (F.statusOf(l) === 'paid') return;
    const u = c(F.bankKey(l.bank), l.bank);
    u.liab += F.num(l.amount);
    u.nL++;
    debt += F.num(l.amount);
    nLiab++;
  });
  let cash = 0;
  (ctx.accounts || []).forEach((a) => {
    const v = F.num(a.available) - F.num(a.hold);
    c(F.bankKey(a.bank), a.bank).cash += v;
    cash += v;
  });
  const label = (x) =>
    (F.bankLabel ? F.bankLabel(x.key, reportLanguage, x.capName || x.name) : '') || x.capName || x.name || '—';
  const banks = Object.values(r)
    .filter((x) => x.cap || x.guar || x.liab)
    .map((x) => ({ ...x, label: label(x), used: x.guar + x.liab, remain: x.cap - x.guar - x.liab }))
    .sort((a, b) => b.cap - a.cap || b.used - a.used);
  const lgs = (ctx.guarantees || [])
    .filter((g) => !F.isFinancing(g.type))
    .map((g) => {
      const st = F.gStatus(g);
      const d = F.daysUntil(g.expiryDate);
      return {
        id: g.id,
        raw: g,
        number: g.number || '',
        bank: g.bank || '',
        bankLabel: (F.bankLabel ? F.bankLabel(F.bankKey(g.bank), reportLanguage, g.bank) : g.bank) || g.bank || '',
        beneficiary: g.beneficiary || '',
        type: String(g.type || '').trim(),
        amount: F.num(g.amount),
        margin: F.num(g.marginAmount),
        marginPct: F.num(g.marginPct),
        expiry: g.expiryDate || '',
        days: d === null || d === undefined ? null : d,
        st,
        act: ACT.includes(st),
        manual: g.manualStatus || '',
        notes: g.notes || '',
      };
    });
  const capRows = banks.filter((x) => x.cap > 0);
  const inv = buildInv(ctx);
  return {
    inv,
    banks,
    lgs,
    debt,
    nLiab,
    cash,
    mode: ctx.mode,
    limTotal: sum(capRows.map((x) => x.cap)),
    usedTotal: sum(capRows.map((x) => x.used)),
    headroom: sum(capRows.map((x) => x.remain)),
  };
}
const G_ST_LABEL = {
  active: ['ساري', 'ok'],
  near: ['قريب الانتهاء', 'warn'],
  critical: ['حرج', 'bad'],
  expired: ['منتهٍ', 'bad'],
  cancelled: ['ملغى', 'info'],
  settled: ['مصفى', 'info'],
};
function lgVisible() {
  const L = liveData();
  if (!L) return [];
  let rows = L.lgs;
  if (lgFilter === 'active') rows = rows.filter((g) => g.act);
  else if (lgFilter === 'soon') rows = rows.filter((g) => g.act && g.days !== null && g.days <= 60);
  else if (lgFilter === 'expired') rows = rows.filter((g) => g.st === 'expired');
  const q = lgSearch.trim();
  if (q)
    rows = rows.filter((g) =>
      [g.number, g.bankLabel, g.beneficiary, g.type, g.notes].join(' ').includes(q),
    );
  return rows
    .slice()
    .sort((a, b) => (a.days === null ? 1e9 : a.days) - (b.days === null ? 1e9 : b.days));
}
function lgRowsHtml() {
  const rows = lgVisible();
  if (!rows.length) return reportText`<tr><td colspan="11" class="muted-cell">لا توجد ضمانات مطابقة.</td></tr>`;
  return rows
    .map((g) => {
      const s = G_ST_LABEL[g.st] || [g.st, 'info'];
      return reportText`<tr><td class="ro">${esc(g.number || '—')}</td><td class="ro">${esc(g.bankLabel)}</td><td class="ro wide-txt" title="${esc(g.raw.purpose || '')}">${esc(g.beneficiary)}</td><td class="ro">${esc(g.type)}</td>
     <td><input class="num" inputmode="decimal" aria-label="القيمة" data-g="${esc(g.id)}" data-k="amount" value="${fmtIn(g.amount)}"></td>
     <td><input class="num pctin" inputmode="decimal" aria-label="نسبة الهامش" data-g="${esc(g.id)}" data-k="marginPct" value="${fmtIn(g.marginPct)}"></td>
     <td class="ro">${full(g.margin)}</td>
     <td><input type="date" aria-label="تاريخ الانتهاء" data-g="${esc(g.id)}" data-k="expiryDate" value="${esc(g.expiry)}"></td>
     <td><select aria-label="الحالة اليدوية" data-g="${esc(g.id)}" data-k="manualStatus"><option value="" ${!g.manual ? 'selected' : ''}>تلقائي</option><option value="ملغى" ${g.manual === 'ملغى' ? 'selected' : ''}>ملغى</option><option value="مصفى" ${g.manual === 'مصفى' || g.manual === 'مُصفّى' ? 'selected' : ''}>مصفى</option></select></td>
     <td class="ro"><span class="pill ${s[1]}">${reportText(s[0])}</span>${g.days !== null && g.act ? reportText` <span class="days">${N(g.days)} يوم</span>` : ''}</td>
     <td><input aria-label="ملاحظات" data-g="${esc(g.id)}" data-k="notes" value="${esc(g.notes)}"></td></tr>`;
    })
    .join('');
}
function liveBoxHtml() {
  const L = liveData();
  if (!L)
    return reportText`<fieldset class="live"><legend>بيانات شاشة الضمانات</legend><p class="live-status">جارٍ تحميل البيانات من شاشة الضمانات…</p></fieldset>`;
  const rates = bankRates();
  const capRows = L.banks
    .map(
      (x) => reportText`<tr><td class="ro">${esc(x.label)}</td>
    <td><input class="num" inputmode="decimal" aria-label="الحد المعتمد" data-cap="${esc(x.capName || x.name)}" ${LIVE.reviewLimits ? 'disabled' : ''} value="${fmtIn(x.cap)}"></td>
    <td class="ro">${full(x.used)}</td><td class="ro ${x.cap && x.remain < 0 ? 'neg' : ''}">${x.cap ? full(x.remain) : '—'}</td>
    <td><input class="num pctin" inputmode="decimal" aria-label="التكلفة السنوية" data-rate="${esc(x.key)}" value="${isFinite(rates[x.key]) ? rates[x.key] : ''}" placeholder="مثال 7.0"></td></tr>`,
    )
    .join('');
  const cnt = {
    active: L.lgs.filter((g) => g.act).length,
    soon: L.lgs.filter((g) => g.act && g.days !== null && g.days <= 60).length,
    expired: L.lgs.filter((g) => g.st === 'expired').length,
    all: L.lgs.length,
  };
  const modeTxt =
    L.mode === 'db'
      ? reportText('<span class="live-dot"></span>متصل بشاشة الضمانات: التعديلات تُحفظ هناك مباشرة ويراها كل المستخدمين.')
      : L.mode === 'browser'
        ? reportText('<span class="live-dot"></span>تُحفظ التعديلات في هذا المتصفح.')
        : reportText('وضع العرض المحلي: التعديلات لن تُحفظ في قاعدة البيانات.');
  return reportText`<fieldset class="live"><legend>حدود التسهيلات حسب البنك</legend>
     <p class="live-status">${modeTxt}</p>
     <div class="tblwrap"><table class="in"><thead><tr><th>البنك</th><th>الحد المعتمد (ر.س)</th><th>المستخدم</th><th>المتاح</th><th>التكلفة السنوية %</th></tr></thead><tbody>${capRows}</tbody></table></div>
     <p class="note small">الحد يُحفظ في شاشة الضمانات. التكلفة السنوية تُحفظ في متصفحك فقط لحساب متوسط تكلفة التمويل. لإضافة بنك جديد استخدم شاشة الضمانات.</p>
   </fieldset>
   <fieldset class="live"><legend>سجل خطابات الضمان</legend>
     <div class="lg-tools"><label>عرض <select id="lgFilter"><option value="active" ${lgFilter === 'active' ? 'selected' : ''}>السارية (${cnt.active})</option><option value="soon" ${lgFilter === 'soon' ? 'selected' : ''}>تنتهي خلال 60 يومًا (${cnt.soon})</option><option value="expired" ${lgFilter === 'expired' ? 'selected' : ''}>منتهية لم تُغلق (${cnt.expired})</option><option value="all" ${lgFilter === 'all' ? 'selected' : ''}>الكل (${cnt.all})</option></select></label>
     <label>بحث <input id="lgSearch" type="search" value="${esc(lgSearch)}" placeholder="الرقم، البنك، المستفيد"></label><span class="saved" id="lgSaved" aria-live="polite"></span></div>
     <div class="tblwrap lg"><table class="in"><thead><tr><th>الرقم</th><th>البنك</th><th>المستفيد</th><th>النوع</th><th>القيمة</th><th>الهامش %</th><th>مبلغ الهامش</th><th>الانتهاء</th><th>الحالة اليدوية</th><th>الحالة</th><th>ملاحظات</th></tr></thead><tbody id="lgBody">${lgRowsHtml()}</tbody></table></div>
     <p class="note small">ضمانات التمويل لا تظهر هنا لأنها تُحتسب ضمن التمويلات القائمة. إضافة ضمان جديد أو حذفه يتم من شاشة الضمانات.</p>
   </fieldset>`;
}
function todayYmd() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}
function flash(id, msg, bad) {
  const el = root.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('bad', !!bad);
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    el.textContent = '';
  }, 4000);
}
function reportNumber(el, schema) {
  const result = schema.safeParse(el.value);
  if (!result.success) {
    el.setAttribute('aria-invalid', 'true');
    flash('lgSaved', validationMessage(result.error.issues[0].message, reportLanguage), true);
    return null;
  }
  el.removeAttribute('aria-invalid');
  return result.data;
}

async function saveLg(el) {
  const id = el.dataset.g,
    k = el.dataset.k,
    g = (LIVE.guarantees || []).find((x) => x.id === id);
  if (!g) return;
  const F = LIVE.fn,
    upd = { ...g };
  if (k === 'amount' || k === 'marginPct') {
    upd[k] = reportNumber(el, k === 'amount' ? positiveMoney : percentage);
    if (upd[k] === null) return;
    upd.marginAmount = +((F.num(upd.amount) * F.num(upd.marginPct)) / 100).toFixed(2);
  } else if (k === 'manualStatus') {
    upd.manualStatus = el.value || null;
    if (el.value === 'ملغى' && !upd.cancelDate) upd.cancelDate = todayYmd();
  } else upd[k] = el.value;
  const result = guaranteeForm.safeParse(upd);
  if (!result.success) {
    const issue = result.error.issues[0];
    el.setAttribute('aria-invalid', 'true');
    flash('lgSaved', issue.path.join('.') + ' — ' + validationMessage(issue.message, reportLanguage), true);
    return;
  }
  el.removeAttribute('aria-invalid');
  if (String(upd[k]) === String(g[k]) && k !== 'manualStatus') return;
  try {
    flash('lgSaved', reportText('جارٍ الحفظ…'));
    await LIVE.saveGuarantee(upd);
    flash('lgSaved', reportText('حُفظ التعديل في شاشة الضمانات'));
  } catch (e) {
    flash('lgSaved', reportText('تعذر الحفظ: تحقق من صلاحية التعديل على اللوحة'), true);
  }
}
async function saveCap(el) {
  const caps = { ...((LIVE.meta && LIVE.meta.caps) || {}) },
    key = el.dataset.cap,
    v = reportNumber(el, nonnegativeMoney);
  if (v === null) return;
  if (v > 0) caps[key] = v;
  else delete caps[key];
  try {
    flash('lgSaved', reportText('جارٍ الحفظ…'));
    await LIVE.saveCaps(caps);
    flash('lgSaved', reportText('حُفظ الحد في شاشة الضمانات'));
  } catch (e) {
    flash('lgSaved', reportText('تعذر حفظ الحد: تحقق من صلاحية التعديل'), true);
  }
}
function bindLive(r) {
  const box = root.getElementById('liveBox');
  if (!box) return;
  box.querySelectorAll('input.num').forEach((el) =>
    el.addEventListener('blur', () => {
      if (!el.classList.contains('pctin') && !el.hasAttribute('aria-invalid')) el.value = fmtIn(el.value);
    }),
  );
  box.addEventListener('change', (e) => {
    const el = e.target;
    if (!editsAllowed && el.id !== 'lgFilter') return;
    if (el.dataset.g) saveLg(el);
    else if (el.dataset.cap !== undefined) saveCap(el);
    else if (el.dataset.rate !== undefined) {
      const v = String(el.value).trim();
      if (v === '') delete bankRates()[el.dataset.rate];
      else bankRates()[el.dataset.rate] = n(v);
      save();
      renderOut(r, false);
    } else if (el.id === 'lgFilter') {
      lgFilter = el.value;
      root.getElementById('lgBody').innerHTML = lgRowsHtml();
      lockReportInputs(root.getElementById('lgBody'));
    }
  });
  const sr = root.getElementById('lgSearch');
  if (sr)
    sr.addEventListener('input', () => {
      lgSearch = sr.value;
      root.getElementById('lgBody').innerHTML = lgRowsHtml();
      lockReportInputs(root.getElementById('lgBody'));
    });
  box.addEventListener('focusout', () => {
    setTimeout(() => {
      if (livePending && !box.contains(root.activeElement)) {
        livePending = false;
        refreshLiveBox();
      }
    }, 50);
  });
}
function refreshLiveBox() {
  const r = REPORTS.find((x) => x.id === current);
  const box = root.getElementById('liveBox');
  if (!box || !r || !r.live) return;
  if (box.contains(root.activeElement)) {
    livePending = true;
    return;
  }
  const scrollEl = box.querySelector('.tblwrap.lg'),
    st = scrollEl ? scrollEl.scrollTop : 0;
  box.innerHTML = liveBoxHtml();
  lockReportInputs(box);
  bindLive(r);
  const s2 = box.querySelector('.tblwrap.lg');
  if (s2) s2.scrollTop = st;
}
function onLiveChanged() {
  if (!mounted) return;
  const r = REPORTS.find((x) => x.id === current);
  if (r && r.dash) {
    renderDash();
    refreshDots();
    return;
  }
  if (r && r.live) refreshLiveBox();
  if (r)
    (r.groups || []).forEach((g) =>
      g.f.forEach((x) => {
        if (x.auto && LD) {
          const el = root.getElementById('f-' + x.k);
          if (el) el.value = fmtIn(x.auto(LD));
        }
      }),
    );
  if (r && LD)
    (r.tables || []).forEach((tb) => {
      if (!tb.auto) return;
      const el = root.getElementById('tbl-' + tb.k);
      if (el) el.outerHTML = tableInput(tb, tb.auto(LD));
    });
  if (r) renderOut(r, false);
  refreshDots();
}

let mounted = false,
  themeObs = null;
function mount(host, language, canWrite = false) {
  editsAllowed = canWrite;
  reportLanguage = language === 'en' ? 'en' : 'ar';
  REPORTS = createReports();
  meta = S._meta || { company: reportText('شركة وشنة'), period: reportText('الربع الثاني 2026') };
  hostEl = host;
  root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + CSS + dashboardStyles + '</style>' + reportText(SHELL);
  lockReportInputs(root);
  const wrap = root.querySelector('.wrap');
  wrap.lang = reportLanguage;
  wrap.dir = reportLanguage === 'ar' ? 'rtl' : 'ltr';
  mounted = true;
  $('#company').value = meta.company;
  $('#period').value = meta.period;
  ['company', 'period'].forEach((id) =>
    $('#' + id).addEventListener('input', (e) => {
      if (!editsAllowed) return;
      meta[id] = e.target.value;
      S._meta = meta;
      save();
      const el = root.querySelector('.sheet .' + (id === 'company' ? 'co' : 'per'));
      if (el) el.textContent = e.target.value;
    }),
  );
  let cur = 'exec';
  try {
    cur = localStorage.getItem('wsh-fin-reports-cur') || 'exec';
  } catch (e) {}
  current = REPORTS.some((r) => r.id === cur) ? cur : 'exec';
  buildNav();
  open(current, false);
  themeObs = new MutationObserver(() => {
    if (mounted && current) {
      const r = REPORTS.find((x) => x.id === current);
      if (r && r.dash) renderDash();
      else if (r) renderOut(r, false);
    }
  });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
function unmount() {
  mounted = false;
  charts.forEach((c) => c.destroy());
  charts = [];
  if (themeObs) themeObs.disconnect();
}
function update(ctx) {
  LIVE = ctx;
  try {
    LD = buildLive(ctx);
  } catch (e) {
    console.error(e);
    LD = null;
  }
  onLiveChanged();
}
export const reports = { mount, unmount, update };
