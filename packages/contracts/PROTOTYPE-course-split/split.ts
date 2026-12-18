// PROTOTYPE — throwaway (wayfinder #10). Builds split.html: for each generated Course (out/runs) and its
// spike-era baseline (out/baseline), the Module/Lesson tree with reading and listening minutes, and a
// Source file × Lesson matrix showing whether Lessons follow files or merge topics across them.
// Run: pnpm exec tsx packages/contracts/PROTOTYPE-course-split/split.ts && open packages/contracts/PROTOTYPE-course-split/split.html
// split.html stays local (gitignored): it embeds third-party Skill text.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const load = (dir: string) =>
	existsSync(join(here, dir))
		? readdirSync(join(here, dir))
				.filter((f) => f.endsWith(".json"))
				.map((f) => JSON.parse(readFileSync(join(here, dir, f), "utf8")))
				.filter((r) => r.ok)
		: [];

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function shape(run: any, label: string) {
	const c = run.generated;
	const rules = new Map(c.rules.map((r: any) => [r.id, r]));
	const files: { path: string; lines: number }[] = [];
	// The manifest isn't in the run file; rebuild file list from source + citations.
	const cited = new Map<string, number>();
	const modules = c.modules.map((m: any) => ({
		id: m.id,
		title: m.title,
		lessons: m.lessons.map((l: any) => {
			const perFile: Record<string, Set<number>> = {};
			const add = (s: any) => {
				perFile[s.file] ??= new Set();
				for (let i = s.fromLine; i <= s.toLine; i++) perFile[s.file].add(i);
			};
			let w = 0;
			let codeLines = 0;
			for (const b of l.blocks) {
				if (b.kind === "prose") {
					w += words(b.markdown);
					b.sources.forEach(add);
				} else if (b.kind === "code") {
					codeLines += b.code.split("\n").length;
					b.sources.forEach(add);
				} else {
					const r: any = rules.get(b.ruleId);
					if (r) {
						w += words(`${r.statement} ${r.rationale}`);
						r.sources.forEach(add);
					}
				}
			}
			const listen = l.listeningScript.sections.join("\n\n");
			for (const f of Object.keys(perFile)) cited.set(f, (cited.get(f) ?? 0) + perFile[f].size);
			return {
				id: l.id,
				title: l.title,
				readMin: +((w + codeLines * 3) / 200).toFixed(1),
				listenChars: listen.length,
				listenMin: +(listen.length / 900).toFixed(1),
				rules: l.blocks.filter((b: any) => b.kind === "rule").length,
				code: l.blocks.filter((b: any) => b.kind === "code").length,
				files: Object.fromEntries(Object.entries(perFile).map(([f, s]) => [f, s.size])),
				blocks: l.blocks.map((b: any) =>
					b.kind === "rule" ? { kind: "rule", rule: rules.get(b.ruleId) ?? { statement: `missing ${b.ruleId}` } } : b,
				),
				script: listen,
			};
		}),
	}));
	for (const f of [...cited.keys()].sort()) files.push({ path: f, lines: cited.get(f) as number });
	return {
		label,
		skill: run.skill,
		tag: run.tag,
		skillType: c.skillType,
		title: c.title,
		summary: c.summary,
		source: run.source,
		minutes: +(run.totals.wallMs / 60000).toFixed(1),
		outTok: run.totals.outputTokens,
		repairs: run.repairsUsed,
		ruleCount: c.rules.length,
		warnings: run.course?.warnings ?? [],
		modules,
		files,
	};
}

const now = load("out/runs").map((r) => shape(r, "new prompt (#21)"));
const base = load("out/baseline").map((r) => shape(r, "spike prompt (#11)"));
const order = ["app-store-preflight", "tdd", "argent-device-interact", "marketing-psychology"];
const rank = (s: string) => {
	const i = order.findIndex((o) => s.startsWith(o));
	return i < 0 ? 99 : i;
};
const skills = [...new Set([...now, ...base].map((c) => c.skill))].sort((a, b) => rank(a) - rank(b));
const data = skills.map((s) => ({ skill: s, now: now.filter((c) => c.skill === s), base: base.filter((c) => c.skill === s) }));

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PROTOTYPE · Course split (#10)</title>
<style>
:root{--bg:#fbfaf7;--fg:#1c1b19;--mut:#77736b;--line:#e4e0d8;--acc:#2f5d8a;--warn:#a2561b;--good:#2f7a4a}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 -apple-system,system-ui,sans-serif;background:var(--bg);color:var(--fg)}
header{padding:16px 24px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:2}
header h1{font-size:16px;margin:0 0 6px}header p{margin:0;color:var(--mut);max-width:980px}
nav{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}nav button{border:1px solid var(--line);background:#fff;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}
nav button.on{background:var(--fg);color:#fff;border-color:var(--fg)}
main{padding:20px 24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(520px,1fr));gap:24px}
.col h2{font-size:15px;margin:0 0 2px}.meta{color:var(--mut);font-size:12px;margin-bottom:10px}
.mod{margin:10px 0 4px;font-weight:600;font-size:13px}
.les{display:grid;grid-template-columns:1fr 52px 52px 30px;gap:6px;padding:4px 6px;border-radius:5px;cursor:pointer;align-items:baseline}
.les:hover{background:#efece5}.les.sel{background:#e2e9f1}.les .t{font-size:13px}.les .n{font-size:12px;color:var(--mut);text-align:right;font-variant-numeric:tabular-nums}
.les .short{color:var(--warn)}.les .f{grid-column:1/-1;font-size:11px;color:var(--mut);margin-top:-3px}
.tot{border-top:1px solid var(--line);margin-top:8px;padding-top:6px;font-size:12px;color:var(--mut)}
table.mx{border-collapse:collapse;font-size:11px;margin-top:14px}table.mx td,table.mx th{border:1px solid var(--line);padding:0;width:16px;height:16px;text-align:center}
table.mx th.fn{text-align:left;padding:0 6px;width:auto;font-weight:400;white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis}
table.mx th.mh{font-weight:600;font-size:10px;padding:2px}
.detail{grid-column:1/-1;border-top:2px solid var(--fg);padding-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:28px}
.detail h3{margin:0 0 8px;font-size:15px}.blk{margin:0 0 10px}.blk pre{background:#f1eee8;padding:8px;border-radius:6px;overflow:auto;font-size:12px;margin:4px 0}
.blk .src{font-size:11px;color:var(--mut)}.rule{border-left:3px solid var(--acc);padding:4px 10px;background:#eef3f8}
.verdict-good{color:var(--good)}.verdict-bad{color:var(--warn)}.script{white-space:pre-wrap;font-size:13px;background:#fff;border:1px solid var(--line);padding:12px;border-radius:8px}
.legend{font-size:11px;color:var(--mut);margin-top:4px}
</style></head><body>
<header><h1>PROTOTYPE · How is a multi-file Skill split into Modules and Lessons? (wayfinder #10)</h1>
<p>Left: Courses generated with the prompt decided in "What does a Course teach" (#21). Right: the same Skill from the generation spike (#11), where available.
Columns: reading minutes (prose and Rules at 200 words a minute, code at 3 words a line), listening minutes (900 characters a minute), Rules placed.
<span style="color:var(--warn)">Orange</span> marks a Listening script under 1,800 characters. The matrix shades each Source file (row) by how many of its lines each Lesson (column) cites. Click a Lesson to read it.</p>
<nav id="nav"></nav></header><main id="main"></main>
<script>
const DATA=${JSON.stringify(data).replace(/</g, "\\u003c")};
let cur=0,sel=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const short=p=>p.replace(/^references\\//,"").replace(/^guidelines\\/by-app-type\\//,"by-app-type/");
function col(c,side){
  const ls=c.modules.flatMap(m=>m.lessons);
  const sum=(k)=>ls.reduce((n,l)=>n+l[k],0).toFixed(0);
  let h='<div class="col"><h2>'+esc(c.label)+' · '+esc(c.title)+'</h2><div class="meta">'+c.skillType+' · '+c.source.files+' Source files, '+(c.source.chars/1000).toFixed(1)+'K chars · '+c.modules.length+' Modules / '+ls.length+' Lessons / '+c.ruleCount+' Rules · '+c.minutes+' min, '+c.outTok+' output tokens'+(c.repairs?' · '+c.repairs+' repair':'')+'</div>';
  h+='<div class="les" style="cursor:default"><span class="n" style="text-align:left">Lesson</span><span class="n">read</span><span class="n">listen</span><span class="n">R</span></div>';
  let li=0;
  c.modules.forEach((m,mi)=>{h+='<div class="mod">'+(mi+1)+'. '+esc(m.title)+'</div>';
    m.lessons.forEach(l=>{const k=side+':'+l.id;const nf=Object.keys(l.files).length;
      h+='<div class="les'+(sel===k?' sel':'')+'" data-k="'+k+'"><span class="t">'+(++li)+'. '+esc(l.title)+'</span><span class="n">'+l.readMin+'</span><span class="n'+(l.listenChars<1800?' short':'')+'">'+l.listenMin+'</span><span class="n">'+l.rules+'</span><span class="f">'+nf+' file'+(nf===1?'':'s')+': '+Object.keys(l.files).map(short).map(esc).join(', ')+'</span></div>';});});
  h+='<div class="tot">Total: '+sum('readMin')+' min reading, '+sum('listenMin')+' min listening. Lessons citing 1 file: '+ls.filter(l=>Object.keys(l.files).length===1).length+' of '+ls.length+'.</div>';
  const fs=c.files.map(f=>f.path);
  h+='<table class="mx"><tr><th class="fn"></th>'+c.modules.map((m,i)=>'<th class="mh" colspan="'+m.lessons.length+'">M'+(i+1)+'</th>').join('')+'</tr>';
  fs.forEach(f=>{h+='<tr><th class="fn" title="'+esc(f)+'">'+esc(short(f))+'</th>';ls.forEach(l=>{const n=l.files[f]||0;const a=n?Math.min(1,.15+n/40):0;h+='<td title="'+esc(l.title)+': '+n+' lines" style="background:rgba(47,93,138,'+a+')"></td>';});h+='</tr>';});
  h+='</table><div class="legend">Rows: cited Source files. Columns: Lessons in order. Uncited files: '+(c.warnings.filter(w=>/never cited|not cited/i.test(w)).length)+'.</div></div>';
  return h;
}
function detail(){
  if(!sel)return'';const [side,id]=sel.split(':');const d=DATA[cur];const c=(side==='now'?d.now:d.base)[0];
  const l=c.modules.flatMap(m=>m.lessons).find(x=>x.id===id);if(!l)return'';
  let listing=0;
  let h='<div class="detail"><div><h3>'+esc(l.title)+'</h3>';
  l.blocks.forEach(b=>{const src=b.kind==='rule'?b.rule.sources:b.sources;const s=(src||[]).map(x=>short(x.file)+' '+x.fromLine+'–'+x.toLine).join(' · ');
    if(b.kind==='prose')h+='<div class="blk">'+esc(b.markdown).replace(/\\n/g,'<br>')+'<div class="src">'+esc(s)+'</div></div>';
    else if(b.kind==='code')h+='<div class="blk"><b>Listing '+(++listing)+'</b> <span class="verdict-'+b.verdict+'">'+b.verdict+'</span> '+esc(b.caption||'')+'<pre>'+esc(b.code)+'</pre><div class="src">'+esc(s)+'</div></div>';
    else h+='<div class="blk rule"><b>'+esc(b.rule.statement)+'</b><br>'+esc(b.rule.rationale||'')+'<div class="src">'+esc(s)+'</div></div>';});
  h+='</div><div><h3>Listening script · '+l.listenChars+' characters</h3><div class="script">'+esc(l.script)+'</div></div></div>';
  return h;
}
function render(){
  document.getElementById('nav').innerHTML=DATA.map((d,i)=>'<button class="'+(i===cur?'on':'')+'" data-i="'+i+'">'+esc(d.skill)+'</button>').join('');
  const d=DATA[cur];
  document.getElementById('main').innerHTML=(d.now[0]?col(d.now[0],'now'):'<div class="col">no new run</div>')+(d.base[0]?col(d.base[0],'base'):'<div class="col"><h2>spike prompt (#11)</h2><div class="meta">Not generated in the spike.</div></div>')+detail();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b){cur=+b.dataset.i;sel=null;render();return}
  const l=e.target.closest('.les[data-k]');if(l){sel=l.dataset.k;render();document.querySelector('.detail')?.scrollIntoView({behavior:'smooth'});}});
render();
</script></body></html>`;
writeFileSync(join(here, "split.html"), html);
console.log(`split.html: ${data.map((d) => `${d.skill} (${d.now.length} new, ${d.base.length} baseline)`).join(", ")}`);
