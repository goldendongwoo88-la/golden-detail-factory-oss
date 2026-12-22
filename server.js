// 골든 상세페이지 팩토리 — 포트 8491
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSettings, saveSettings, maskKey, MODELS } from './src/config.js';
import { buildSections, templateHeadlines } from './src/sections.js';
import { polishCopy, koError } from './src/copy.js';
import { makeSalesKit, portfolioCaption } from './src/saleskit.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(HERE, 'public')));

const PORT = Number(process.env.PORT || 8491);
const HOST = process.env.HOST || '127.0.0.1';

app.get('/api/health', (req, res) => {
  const s = getSettings();
  res.json({ ok: true, hasKey: !!s.apiKey, model: s.model, brand: s.brand,
    models: Object.entries(MODELS).map(([id, m]) => ({ id, label: m.label })) });
});

app.get('/api/settings', (req, res) => {
  const s = getSettings();
  res.json({ model: s.model, brand: s.brand, apiKeyMasked: maskKey(s.apiKey), hasKey: !!s.apiKey, dailyBudgetUsd: s.dailyBudgetUsd });
});
app.post('/api/settings', (req, res) => {
  const patch = { ...req.body };
  if (patch.apiKey && /…/.test(patch.apiKey)) delete patch.apiKey; // 마스킹된 값은 저장 안 함
  const s = saveSettings(patch);
  res.json({ ok: true, settings: { model: s.model, brand: s.brand, apiKeyMasked: maskKey(s.apiKey), hasKey: !!s.apiKey, dailyBudgetUsd: s.dailyBudgetUsd } });
});

// 🏗 섹션 구조 — 결정론(0원)
app.post('/api/sections', (req, res) => {
  try {
    const built = buildSections(req.body || {});
    res.json({ ok: true, ...built, headlineCandidates: templateHeadlines(req.body || {}) });
  } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});

// ✍ AI 카피 다듬기 — 선택. 키/크레딧 없으면 템플릿 폴백 안내
app.post('/api/copy', async (req, res) => {
  try {
    const r = await polishCopy(req.body || {});
    res.json({ ok: true, ...r });
  } catch (e) {
    if (e.code === 'no_key') return res.json({ ok: false, fallback: true, error: 'AI 키가 없어 템플릿 문구로 진행합니다.', headlineCandidates: templateHeadlines(req.body || {}) });
    res.status(400).json({ ok: false, error: koError(e), headlineCandidates: templateHeadlines(req.body || {}) });
  }
});

// 💼 판매부 — 크몽 대행 서비스 등록 키트 (결정론, 0원)
app.get('/api/saleskit', (req, res) => {
  const s = getSettings();
  res.json({ ok: true, ...makeSalesKit({ brand: s.brand, niche: req.query.niche || '' }) });
});
app.get('/api/portfolio-caption', (req, res) => res.json({ ok: true, text: portfolioCaption(req.query.product) }));

app.listen(PORT, HOST, () => console.log(`골든 상세페이지 팩토리 → http://${HOST}:${PORT}`));
