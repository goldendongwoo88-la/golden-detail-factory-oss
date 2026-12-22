// 설정 — 상세페이지 팩토리. 스냅 팩토리 패턴 재사용(일일 예산 가드 포함).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 앱 폴더에 고정 (launch.json은 루트 cwd, start.cmd는 앱 cwd — 둘 다 대응)
const APP = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DATA = path.join(APP, 'data');
const FILE = path.join(DATA, 'settings.json');
const SPEND = path.join(DATA, 'spend.json');

export const MODELS = {
  'claude-haiku-4-5-20251001': { label: 'Haiku 4.5 (저렴·빠름 · 권장)', inUsd: 1.0, outUsd: 5.0 },
  'claude-sonnet-5': { label: 'Sonnet 5 (고품질)', inUsd: 3.0, outUsd: 15.0 },
};

const DEFAULTS = {
  apiKey: '',
  model: 'claude-haiku-4-5-20251001',
  brand: '골든',
  dailyBudgetUsd: 0.5,
};

export function getSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
  catch { return { ...DEFAULTS }; }
}
export function saveSettings(patch = {}) {
  const next = { ...getSettings() };
  for (const k of ['apiKey', 'model', 'brand', 'dailyBudgetUsd']) if (patch[k] !== undefined && patch[k] !== null) next[k] = patch[k];
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(next, null, 2));
  return next;
}
export function maskKey(k) { return k ? k.slice(0, 7) + '…' + k.slice(-4) : ''; }

// 일일 예산 가드
function todayKey() { return new Date().toISOString().slice(0, 10); }
export function todaySpendUsd() {
  try { const d = JSON.parse(fs.readFileSync(SPEND, 'utf8')); return d.date === todayKey() ? d.usd : 0; }
  catch { return 0; }
}
export function assertBudget(estUsd = 0) {
  const s = getSettings();
  const spent = todaySpendUsd();
  if (spent + estUsd > s.dailyBudgetUsd) {
    const e = new Error(`오늘 예산(${s.dailyBudgetUsd}달러)을 넘어서 멈췄습니다. 지금까지 약 ${spent.toFixed(3)}달러 썼습니다. 설정에서 한도를 올리거나 내일 다시 진행하세요.`);
    e.code = 'budget'; throw e;
  }
}
export function addSpend(usd = 0) {
  fs.mkdirSync(DATA, { recursive: true });
  const cur = todaySpendUsd();
  fs.writeFileSync(SPEND, JSON.stringify({ date: todayKey(), usd: +(cur + usd).toFixed(4) }));
}
