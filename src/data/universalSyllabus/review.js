/** Review files of the merged tree (see scripts/universal-syllabus.js). */
const HOW = { merged: 'मिलाया', matched: 'नाम से मिलाया', added: 'नई पंक्ति बनी', retired: 'पुराना नाम' };

export function reviewText({ subjects }) {
  const out = [];
  for (const s of subjects) {
    out.push('', `=== ${s.en} (${s.hi}) ===`);
    for (const t of s.topics) {
      out.push('', `${t.en} (${t.hi})${t.timeSensitive ? ' [time-sensitive]' : ''}`);
      for (const u of t.subtopics) {
        out.push(`  - ${u.group ? `${u.group.en} > ` : ''}${u.en} (${u.hi})${u.figure ? ' [needs figure]' : ''}`);
        for (const m of u.minis) out.push(`      . ${m.en}${m.addedFrom ? `   [from ${m.addedFrom}]` : ''}`);
      }
    }
  }
  return `${out.join('\n').trim()}\n`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const count = (n) => n.toLocaleString('en-IN');

export function reviewHtml({ subjects, exams, doubtful, stats }) {
  const examName = new Map(exams.map((e) => [e.id, e.name]));
  const unit = (u) => {
    const absorbed = u.absorbed.filter((a) => a.how !== 'retired');
    const search = [u.en, u.hi, ...u.minis.flatMap((m) => [m.en, m.hi]), ...absorbed.map((a) => a.en)].join(' ').toLowerCase();
    return `<details class="u" data-s="${esc(search)}"><summary>${u.group ? `<i>${esc(u.group.en)} › </i>` : ''}<b>${esc(u.en)}</b> <span lang="hi">${esc(u.hi)}</span>
<small>${u.minis.length ? `${u.minis.length} mini-topics · ` : ''}${u.exams.length} exams${absorbed.length ? ` · ${absorbed.length} पुरानी पंक्तियाँ मिलीं` : ''}${u.figure ? ' · चित्र वाले सवाल' : ''}</small></summary>
${u.minis.length ? `<ul>${u.minis.map((m) => `<li>${esc(m.en)} <span lang="hi">${esc(m.hi)}</span>${m.addedFrom ? ' <em>जोड़ा गया</em>' : ''}</li>`).join('')}</ul>` : ''}
${absorbed.length ? `<p>इसमें मिली पुरानी पंक्तियाँ:</p><ul class="old">${absorbed.map((a) => `<li>${esc(a.en)} <code>${esc(a.id)}</code> (${HOW[a.how]})</li>`).join('')}</ul>` : ''}
<p class="ex">Exams: ${u.exams.length ? u.exams.map((e) => esc(examName.get(e))).join(', ') : 'अभी किसी exam से नहीं जुड़ा'}</p></details>`;
  };
  const subject = (s) => {
    const n = s.topics.reduce((a, t) => a + t.subtopics.length, 0);
    return `<section class="s"><h2 id="${s.id}">${esc(s.en)} <span lang="hi">${esc(s.hi)}</span> <small>${s.topics.length} topics · ${n} subtopics</small></h2>
${s.topics.map((t) => `<details class="t"><summary><b>${esc(t.en)}</b> <span lang="hi">${esc(t.hi)}</span> <small>${t.subtopics.length} subtopics${t.timeSensitive ? ' · हर महीने बदलने वाला' : ''}</small></summary>${t.subtopics.map(unit).join('')}</details>`).join('\n')}</section>`;
  };
  return `<!DOCTYPE html>
<html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Universal Syllabus: review</title>
<style>
:root{--bg:#f8fafc;--card:#fff;--line:#e2e8f0;--text:#0f172a;--mute:#475569;--main:#4338ca}
@media(prefers-color-scheme:dark){:root{--bg:#0b1120;--card:#111827;--line:#1f2937;--text:#f1f5f9;--mute:#94a3b8;--main:#a5b4fc}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 system-ui,"Nirmala UI","Noto Sans Devanagari",sans-serif}
main{max-width:1000px;margin:0 auto;padding:24px 16px}h1{margin:0 0 8px}h2{margin:32px 0 8px}small,.ex,[lang=hi],i{color:var(--mute);font-weight:400}small{font-size:14px}
h1[lang=hi]{color:var(--text)}details{border:1px solid var(--line);border-radius:10px;background:var(--card);margin:8px 0;padding:0 12px}summary{cursor:pointer;padding:10px 0}
details.u{margin:8px 0 8px 8px}ul{margin:4px 0 12px;padding-left:22px}em{color:var(--main);font-style:normal;font-size:14px}code{font-size:13px;overflow-wrap:anywhere}
.bar{position:sticky;top:0;background:var(--bg);padding:12px 0;z-index:1}input{width:100%;min-height:44px;font:inherit;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--text)}
nav{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:8px}a{color:var(--main)}.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid var(--line);padding:8px;text-align:left;vertical-align:top}[hidden]{display:none}
</style></head><body><main>
<h1 lang="hi">Universal Syllabus: जाँच के लिए</h1>
<p>यह सिर्फ़ देखने के लिए है। Database में कुछ save नहीं हुआ है।</p>
<p>सारे exams की ${count(stats.oldLeaves)} अलग-अलग पंक्तियाँ अब ${count(stats.topics)} topics, ${count(stats.subtopics)} subtopics और ${count(stats.minis)} mini-topics में हैं। हर पुरानी पंक्ति की नई जगह तय है। Topic या subtopic पर click करने से अंदर की चीज़ें खुलती हैं।</p>
<h2>आपके फ़ैसले वाले जोड़े</h2>
<p>ये मिलते-जुलते हैं, पर अभी अलग रखे हैं।</p>
<div class="wrap"><table><tr><th>पहला</th><th>दूसरा</th><th>अलग क्यों रखा</th></tr>
${doubtful.map((d) => `<tr><td>${esc(d.a.en)}<br><small>${esc(d.a.where.join(', '))}</small></td><td>${esc(d.b.en)}<br><small>${esc(d.b.where.join(', '))}</small></td><td>${esc(d.why)}</td></tr>`).join('\n')}</table></div>
<div class="bar"><input id="q" type="search" aria-label="Topic खोजें" placeholder="Topic, subtopic या पुराना नाम खोजें"><nav>${subjects.map((s) => `<a href="#${s.id}">${esc(s.en)}</a>`).join('')}</nav></div>
<p id="none" hidden>इस नाम से कुछ नहीं मिला।</p>
${subjects.map(subject).join('\n')}
</main><script>
const q=document.getElementById('q'),S=[...document.querySelectorAll('.s')];
q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase();let any=false;
for(const s of S){let sOn=false;for(const t of s.querySelectorAll('.t')){const own=t.querySelector('summary').textContent.toLowerCase().includes(v);let on=false;
for(const u of t.querySelectorAll('.u')){const hit=!v||own||u.dataset.s.includes(v);u.hidden=!hit;on=on||hit}t.hidden=!on;t.open=!!v&&on;sOn=sOn||on}s.hidden=!sOn;any=any||sOn}
document.getElementById('none').hidden=any});
</script></body></html>
`;
}
