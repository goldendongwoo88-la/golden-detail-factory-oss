// ✍ 카피부 — AI로 섹션 문구를 다듬는다(선택). 키 없으면 templateHeadlines 폴백(0원).
// 지어내지 않는다: 메모의 사실만 재구성. 없는 효능·후기·수치는 생성 금지(프롬프트에 강제).
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { getSettings, MODELS, assertBudget, addSpend } from './config.js';

const CopySchema = z.object({
  headline: z.string(),
  sub: z.string(),
  featureLines: z.array(z.string()).min(2).max(5),
  ctaText: z.string(),
});

export function koError(err) {
  const msg = String(err?.message || err);
  if (/credit balance is too low/i.test(msg)) return 'AI 크레딧이 부족합니다. 잔액을 충전하면 카피부가 다시 동작합니다. (충전 전에도 템플릿 문구로 상세페이지는 만들어집니다.)';
  if (/api key|x-api-key|401/i.test(msg)) return 'AI 키가 없거나 잘못됐습니다. 설정에서 키를 넣으면 카피부가 동작합니다. (없어도 템플릿 문구로 동작.)';
  if (err?.code === 'budget') return msg;
  return 'AI 카피 생성 중 문제가 발생했습니다: ' + msg;
}

export async function polishCopy(memo) {
  const s = getSettings();
  if (!s.apiKey) { const e = new Error('no key'); e.code = 'no_key'; throw e; }
  assertBudget(0.02);
  const client = new Anthropic({ apiKey: s.apiKey });
  const facts = JSON.stringify(memo).slice(0, 2000);
  const r = await client.messages.parse({
    model: s.model,
    max_tokens: 900,
    messages: [{
      role: 'user',
      content: `너는 한국 스마트스토어 상세페이지 카피라이터다. 아래 셀러의 사실 메모만 근거로 상세페이지 문구를 다듬어라.
반드시 지킬 것:
- 메모에 없는 효능·수치·후기·수상 내역은 절대 지어내지 마라 (표시광고법 위반).
- "최고", "1위", "유일" 같은 검증 불가 최상급 금지.
- 과장 없이, 타깃이 공감할 사실적 설득 문구로.
셀러 메모: ${facts}`,
    }],
    output_config: { format: zodOutputFormat(CopySchema) },
  });
  const usd = estCost(s.model, r.usage);
  addSpend(usd);
  return { copy: r.parsed_output, usd };
}

function estCost(model, usage) {
  const m = MODELS[model] || MODELS['claude-haiku-4-5-20251001'];
  const inTok = usage?.input_tokens || 0, outTok = usage?.output_tokens || 0;
  return +(((inTok / 1e6) * m.inUsd) + ((outTok / 1e6) * m.outUsd)).toFixed(4);
}
