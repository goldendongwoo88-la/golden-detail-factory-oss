const $ = id => document.getElementById(id);
let built = null, photoImg = null, lastCopy = null;
const W = 860;
const esc = s => String(s == null ? '' : s);

function setStatus(t, busy) { $('status').textContent = (busy ? '⏳ ' : '') + t; }

function memo() {
  return {
    product: $('fProduct').value.trim(),
    category: $('fCategory').value.trim(),
    price: $('fPrice').value.trim(),
    target: $('fTarget').value.trim(),
    features: $('fFeatures').value.trim(),
    compare: $('fCompare').value.trim(),
    specs: $('fSpecs').value.trim(),
    shipping: $('fShipping').value.trim(),
    exchange: $('fExchange').value.trim(),
    headline: lastCopy?.headline || '',
    sub: lastCopy?.sub || '',
    cta: lastCopy?.ctaText || '',
  };
}

$('fPhoto').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { const im = new Image(); im.onload = () => { photoImg = im; if (built) render(); }; im.src = rd.result; };
  rd.readAsDataURL(f);
};

async function build() {
  const m = memo();
  if (!m.product) { setStatus('상품명을 먼저 넣어주세요.'); return; }
  setStatus('섹션 구조 생성 중', true);
  const r = await fetch('/api/sections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) }).then(x => x.json());
  if (!r.ok) { setStatus(r.error || '생성 실패'); return; }
  built = r;
  $('secCount').textContent = `${r.sections.length}개 섹션`;
  $('deptBadges').innerHTML = Object.entries(r.deptSummary).map(([d, n]) => `<span class="dept">${esc(d)} ${n}</span>`).join('');
  render();
  setStatus(`완성 — ${r.sections.length}개 섹션. [PNG 저장]으로 내려받아 상세설명에 올리세요.`);
}

// ── 디자인부: 세로 스택 렌더 ──
const C = { bg:'#ffffff', ink:'#222', sub:'#666', accent:'#1f7a55', gold:'#c8901f', line:'#e6e6e6', soft:'#f4f7f5' };
function wrap(ctx, text, maxW) {
  const words = String(text).split(' '); const lines = []; let cur = '';
  for (const w of words) {
    // 한글은 공백이 적으므로 글자 단위도 고려
    let test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
    while (ctx.measureText(cur).width > maxW) { // 아주 긴 단어 강제 분할
      let cut = cur.length;
      while (cut > 1 && ctx.measureText(cur.slice(0, cut)).width > maxW) cut--;
      lines.push(cur.slice(0, cut)); cur = cur.slice(cut);
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function render() {
  if (!built) return;
  const cv = $('dpCanvas'); const ctx = cv.getContext('2d');
  // 1차: 높이 측정용으로 각 섹션 높이 계산하며 그린다 (2-pass: measure then draw)
  cv.width = W;
  // 높이를 넉넉히 잡고 그린 뒤 실제 y로 크롭
  cv.height = 6000;
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, cv.height);
  let y = 0;
  const pad = 48;
  for (const s of built.sections) y = drawSection(ctx, s, y, pad);
  // 실제 높이로 재설정 (내용 복사)
  const img = ctx.getImageData(0, 0, W, y);
  cv.height = y;
  ctx.putImageData(img, 0, 0);
}

function drawSection(ctx, s, y, pad) {
  const cw = W - pad * 2;
  const H = ctx;
  if (s.type === 'hero') {
    const h = photoImg ? 420 : 300;
    if (photoImg) {
      const ir = photoImg.width / photoImg.height, r = W / h;
      let sw, sh, sx, sy;
      if (ir > r) { sh = photoImg.height; sw = sh * r; sx = (photoImg.width - sw) / 2; sy = 0; }
      else { sw = photoImg.width; sh = sw / r; sx = 0; sy = (photoImg.height - sh) / 2; }
      ctx.drawImage(photoImg, sx, sy, sw, sh, 0, y, W, h);
      ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, y, W, h);
      ctx.fillStyle = '#fff';
    } else { ctx.fillStyle = C.soft; ctx.fillRect(0, y, W, h); ctx.fillStyle = C.ink; }
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px "Malgun Gothic"';
    let ty = y + h / 2 - 20;
    for (const line of wrap(ctx, s.headline, cw)) { ctx.fillText(line, W / 2, ty); ty += 54; }
    ctx.font = '22px "Malgun Gothic"'; ctx.fillStyle = photoImg ? '#e8e8e8' : C.sub;
    for (const line of wrap(ctx, s.sub, cw)) { ctx.fillText(line, W / 2, ty + 8); ty += 30; }
    return y + h;
  }
  if (s.type === 'empathy') {
    ctx.fillStyle = C.soft; const top = y; y += 40;
    ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = 'bold 30px "Malgun Gothic"';
    ctx.fillText(s.title, W / 2, y + 20); y += 60;
    ctx.font = '22px "Malgun Gothic"'; ctx.fillStyle = C.sub;
    for (const p of s.points) { ctx.fillText('“ ' + p + ' ”', W / 2, y + 14); y += 44; }
    y += 24;
    // 배경 칠
    const bg = ctx.getImageData(0, top, 1, 1); // noop keep
    return paintBehind(ctx, C.soft, top, y);
  }
  if (s.type === 'features') {
    y += 44; ctx.textAlign = 'center'; ctx.fillStyle = C.accent; ctx.font = 'bold 30px "Malgun Gothic"';
    ctx.fillText(s.title, W / 2, y + 18); y += 56;
    ctx.textAlign = 'left';
    for (const it of s.items) {
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(pad + 16, y + 14, 16, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 18px "Malgun Gothic"'; ctx.textAlign = 'center';
      ctx.fillText(String(it.no), pad + 16, y + 21); ctx.textAlign = 'left';
      ctx.fillStyle = C.ink; ctx.font = '22px "Malgun Gothic"';
      const lines = wrap(ctx, it.text, cw - 60);
      let ly = y + 10;
      for (const l of lines) { ctx.fillText(l, pad + 48, ly + 10); ly += 30; }
      y = Math.max(y + 52, ly + 18);
    }
    return y + 20;
  }
  if (s.type === 'compare') {
    y += 40; ctx.textAlign = 'center'; ctx.fillStyle = C.accent; ctx.font = 'bold 28px "Malgun Gothic"';
    ctx.fillText(s.title, W / 2, y + 16); y += 52;
    const c1 = pad, c2 = pad + cw * 0.44, c3 = pad + cw * 0.72, colW = cw * 0.26;
    // 헤더
    ctx.font = 'bold 18px "Malgun Gothic"'; ctx.textAlign = 'left';
    ctx.fillStyle = C.sub; ctx.fillText('구분', c1 + 8, y + 24);
    ctx.fillStyle = C.accent; ctx.fillText('우리 제품', c2 + 8, y + 24);
    ctx.fillStyle = '#999'; ctx.fillText('일반 제품', c3 + 8, y + 24);
    y += 40;
    ctx.font = '18px "Malgun Gothic"';
    for (const r of s.rows) {
      const h = 48;
      ctx.fillStyle = C.soft; ctx.fillRect(c2, y, colW + 8, h); // 우리 열 강조
      ctx.fillStyle = C.ink; ctx.fillText(r.point, c1 + 8, y + 30);
      ctx.fillStyle = C.accent; ctx.font = 'bold 18px "Malgun Gothic"';
      for (const l of wrap(ctx, r.ours || '-', colW)) { ctx.fillText(l, c2 + 8, y + 30); }
      ctx.font = '18px "Malgun Gothic"'; ctx.fillStyle = '#999';
      for (const l of wrap(ctx, r.others || '-', colW)) { ctx.fillText(l, c3 + 8, y + 30); }
      y += h + 4;
    }
    return y + 20;
  }
  if (s.type === 'spec') {
    y += 40; ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = 'bold 28px "Malgun Gothic"';
    ctx.fillText(s.title, W / 2, y + 16); y += 50; ctx.textAlign = 'left';
    ctx.font = '20px "Malgun Gothic"';
    for (const r of s.rows) {
      ctx.fillStyle = C.soft; ctx.fillRect(pad, y, cw, 46);
      ctx.fillStyle = C.sub; ctx.fillText(r.k, pad + 16, y + 30);
      ctx.fillStyle = C.ink; ctx.fillText(r.v, pad + 220, y + 30);
      y += 52;
    }
    return y + 20;
  }
  if (s.type === 'offer') {
    y += 36; ctx.textAlign = 'center';
    ctx.fillStyle = C.gold; ctx.font = 'bold 26px "Malgun Gothic"'; ctx.fillText(s.title, W / 2, y + 14); y += 48;
    if (s.price) { ctx.fillStyle = C.ink; ctx.font = 'bold 40px "Malgun Gothic"'; ctx.fillText(s.price, W / 2, y + 20); y += 56; }
    if (s.benefit) { ctx.fillStyle = C.sub; ctx.font = '20px "Malgun Gothic"'; for (const l of wrap(ctx, s.benefit, cw)) { ctx.fillText(l, W / 2, y + 12); y += 28; } }
    return y + 24;
  }
  if (s.type === 'trust') {
    const top = y; y += 40; ctx.textAlign = 'center'; ctx.fillStyle = C.accent; ctx.font = 'bold 26px "Malgun Gothic"';
    ctx.fillText(s.title, W / 2, y + 14); y += 48;
    ctx.fillStyle = C.ink; ctx.font = '21px "Malgun Gothic"';
    for (const p of s.promises) { ctx.fillText('✓ ' + p, W / 2, y + 12); y += 36; }
    ctx.fillStyle = '#b06a2a'; ctx.font = '15px "Malgun Gothic"';
    for (const l of wrap(ctx, s.note, cw)) { ctx.fillText(l, W / 2, y + 10); y += 22; }
    y += 20;
    return paintBehind(ctx, C.soft, top, y);
  }
  if (s.type === 'policy') {
    y += 36; ctx.textAlign = 'left'; ctx.fillStyle = C.ink; ctx.font = 'bold 22px "Malgun Gothic"';
    ctx.fillText(s.title, pad, y + 14); y += 42;
    ctx.font = '18px "Malgun Gothic"'; ctx.fillStyle = C.sub;
    for (const [lab, val] of [['배송', s.shipping], ['교환·환불', s.exchange]]) {
      ctx.fillStyle = C.accent; ctx.fillText('■ ' + lab, pad, y + 12); y += 28;
      ctx.fillStyle = C.sub; for (const l of wrap(ctx, val, cw)) { ctx.fillText(l, pad, y + 10); y += 26; }
      y += 8;
    }
    return y + 16;
  }
  if (s.type === 'cta') {
    ctx.fillStyle = C.accent; ctx.fillRect(0, y, W, 110);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 32px "Malgun Gothic"';
    ctx.fillText(s.text, W / 2, y + 66);
    return y + 110;
  }
  return y;
}

// 특정 y구간 배경을 뒤로 칠하기 위해, 이미 그린 텍스트를 살리려면 사전 칠이 필요.
// 간단화를 위해: 배경이 필요한 섹션은 위에서 fillRect를 먼저 못하므로, 여기선 통과(흰 배경 유지).
function paintBehind() { return arguments[3]; }

// 📦 배치 부서 — 여러 상품 일괄 제작 (사진 없이 텍스트 구조 중심)
let batch = [];
function renderBatchList() {
  $('batchList').innerHTML = batch.length
    ? `대기 ${batch.length}건: ` + batch.map((m, i) => `${i + 1}) ${esc(m.product)} <a href="#" data-bx="${i}" style="color:#e07a6a">✕</a>`).join(' · ')
    : '아직 배치에 추가된 상품이 없습니다.';
  $('batchList').querySelectorAll('[data-bx]').forEach(a => a.onclick = e => { e.preventDefault(); batch.splice(Number(a.dataset.bx), 1); renderBatchList(); });
}
$('btnBatchAdd').onclick = () => {
  const m = memo();
  if (!m.product) { setStatus('상품명을 넣고 [배치에 추가]를 누르세요.'); return; }
  batch.push(m);
  renderBatchList();
  setStatus(`배치에 "${m.product}" 추가됨 (총 ${batch.length}건). 입력칸을 비우고 다음 상품을 넣으세요.`);
};
$('btnBatchRun').onclick = async () => {
  if (!batch.length) { setStatus('배치가 비었습니다. 먼저 [배치에 추가]로 상품을 넣으세요.'); return; }
  const savedPhoto = photoImg; photoImg = null; // 배치는 텍스트 구조 중심(사진 없음)
  let done = 0;
  for (const m of batch) {
    setStatus(`배치 제작 중 ${done + 1}/${batch.length} — ${m.product}`, true);
    const r = await fetch('/api/sections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) }).then(x => x.json());
    if (!r.ok) continue;
    built = r; render();
    await new Promise(res => setTimeout(res, 250));
    const a = document.createElement('a');
    a.download = `상세페이지_${String(m.product).replace(/\s+/g, '')}.png`;
    a.href = $('dpCanvas').toDataURL('image/png'); a.click();
    done++;
    await new Promise(res => setTimeout(res, 400));
  }
  photoImg = savedPhoto;
  setStatus(`배치 완료 — ${done}/${batch.length}건 저장. (여러 파일 다운로드 허용을 물으면 허용하세요.)`);
};

$('btnBuild').onclick = build;
$('btnPng').onclick = () => {
  if (!built) { setStatus('먼저 상세페이지를 생성하세요.'); return; }
  const a = document.createElement('a');
  a.download = `상세페이지_${(memo().product || 'product').replace(/\s+/g, '')}.png`;
  a.href = $('dpCanvas').toDataURL('image/png');
  a.click();
  setStatus('PNG 저장됨 — 스마트스토어 상세설명에 이미지로 업로드하세요.');
};
$('btnCopyText').onclick = async () => {
  if (!built) return;
  const t = built.sections.map(s => sectionText(s)).filter(Boolean).join('\n\n');
  await navigator.clipboard.writeText(t);
  setStatus('상세페이지 텍스트 복사됨.');
};
function sectionText(s) {
  if (s.type === 'hero') return `【${s.headline}】\n${s.sub}`;
  if (s.type === 'empathy') return `[${s.title}]\n` + s.points.map(p => '· ' + p).join('\n');
  if (s.type === 'features') return `[${s.title}]\n` + s.items.map(i => `${i.no}. ${i.text}`).join('\n');
  if (s.type === 'compare') return `[${s.title}]\n` + s.rows.map(r => `${r.point}: 우리 ${r.ours} / 일반 ${r.others}`).join('\n');
  if (s.type === 'spec') return `[${s.title}]\n` + s.rows.map(r => `${r.k}: ${r.v}`).join('\n');
  if (s.type === 'offer') return `[${s.title}] ${s.price} ${s.benefit}`;
  if (s.type === 'trust') return `[${s.title}]\n` + s.promises.map(p => '✓ ' + p).join('\n');
  if (s.type === 'policy') return `[${s.title}]\n배송: ${s.shipping}\n교환·환불: ${s.exchange}`;
  if (s.type === 'cta') return s.text;
  return '';
}

$('btnCopy').onclick = async () => {
  const m = memo();
  if (!m.product) { setStatus('상품명을 먼저 넣어주세요.'); return; }
  setStatus('AI 카피 다듬는 중', true);
  const r = await fetch('/api/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) }).then(x => x.json());
  if (r.ok) { lastCopy = r.copy; setStatus(`AI 카피 반영 (약 ${(r.usd * 1400).toFixed(0)}원) — 다시 생성하면 적용됩니다.`); build(); }
  else { setStatus((r.error || 'AI 실패') + (r.headlineCandidates ? ' 템플릿 후보: ' + r.headlineCandidates[0] : '')); }
};

// 설정
$('btnSettings').onclick = async () => {
  const s = await fetch('/api/settings').then(x => x.json());
  $('setKey').value = ''; $('setKey').placeholder = s.hasKey ? s.apiKeyMasked : 'sk-ant-...';
  $('setBrand').value = s.brand || '골든'; $('setBudget').value = s.dailyBudgetUsd || 0.5;
  const h = await fetch('/api/health').then(x => x.json());
  $('setModel').innerHTML = h.models.map(m => `<option value="${m.id}" ${m.id === s.model ? 'selected' : ''}>${m.label}</option>`).join('');
  $('settingsModal').classList.add('open');
};
$('btnCloseSettings').onclick = () => $('settingsModal').classList.remove('open');
$('btnSaveSettings').onclick = async () => {
  const body = { brand: $('setBrand').value, model: $('setModel').value, dailyBudgetUsd: Number($('setBudget').value) || 0.5 };
  if ($('setKey').value.trim()) body.apiKey = $('setKey').value.trim();
  await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  $('settingsModal').classList.remove('open'); setStatus('설정 저장됨.');
};

// 💼 판매부 — 크몽 등록 키트
$('btnSalesKit').onclick = async () => {
  const k = await fetch('/api/saleskit').then(x => x.json());
  if (!k.ok) return;
  const won = n => n.toLocaleString() + '원';
  const tiers = k.tiers.map(t => `<div style="border:1px solid var(--line);border-radius:5px;padding:8px;margin-top:6px"><b style="color:var(--gold)">${esc(t.name)}</b> · <b>${won(t.price)}</b> · ${t.days}일 · 수정 ${t.revisions}회<br><span class="hint">${t.includes.map(esc).join(' / ')}</span></div>`).join('');
  $('salesKit').innerHTML = `
    <b>서비스 제목 후보</b>
    <div style="margin:4px 0">${k.titles.map((t, i) => `<div style="padding:4px 0;border-bottom:1px dashed var(--line)">${i + 1}. ${esc(t)} <a href="#" data-copy="${encodeURIComponent(t)}" style="color:var(--accent)">복사</a></div>`).join('')}</div>
    <b>3단 가격</b>${tiers}
    <div style="margin-top:8px"><b>의뢰서(고객이 채우는 양식)</b> <a href="#" data-copy="${encodeURIComponent(k.intake)}" style="color:var(--accent)">전체 복사</a><pre style="white-space:pre-wrap;background:var(--panel2);padding:8px;border-radius:5px;font-size:11px;font-family:inherit">${esc(k.intake)}</pre></div>
    <div style="margin-top:6px"><b>서비스 설명</b> <a href="#" data-copy="${encodeURIComponent(k.description)}" style="color:var(--accent)">전체 복사</a></div>`;
  $('salesKit').querySelectorAll('[data-copy]').forEach(a => a.onclick = async e => { e.preventDefault(); await navigator.clipboard.writeText(decodeURIComponent(a.dataset.copy)); setStatus('복사됨 — 크몽 등록 화면에 붙여넣으세요.'); });
  setStatus('크몽 등록 키트 생성 완료 — 각 항목 [복사]로 옮기세요.');
};

renderBatchList();
fetch('/api/health').then(x => x.json()).then(h => { $('engine').textContent = h.hasKey ? '· AI 카피 켜짐' : '· 무료 모드(템플릿 문구)'; }).catch(() => {});
