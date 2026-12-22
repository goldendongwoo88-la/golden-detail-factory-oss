// 🏗 기획부 + 스펙부 + 신뢰부 — 셀러의 '사실 메모'만으로 고전환 상세페이지 섹션 구조를 짠다.
// 전부 결정론(AI 미사용 = 0원). 지어내지 않는다: 메모에 없는 효능·후기는 만들지 않는다(표시광고법).
// 한국 스마트스토어 상세페이지 표준 흐름을 코드로 고정.

// 셀러 입력(메모): { product, category, price, target, features[], specs[{k,v}], shipping, exchange, benefit }
export function buildSections(memo = {}) {
  const m = normalize(memo);
  const sections = [];

  // 1) 후킹 헤드라인 — 과장 금지, 카테고리·타깃 기반의 사실적 후킹
  sections.push({
    type: 'hero',
    dept: '기획부',
    headline: m.headline || defaultHeadline(m),
    sub: m.sub || (m.target ? `${m.target}을(를) 위한 ${m.product}` : m.product),
  });

  // 2) 공감/문제제기 — 타깃의 실제 고민 (메모에 있으면 사용, 없으면 카테고리 기본)
  sections.push({
    type: 'empathy',
    dept: '기획부',
    title: '혹시 이런 점, 불편하지 않으셨나요?',
    points: m.pains.length ? m.pains : categoryPains(m.category),
  });

  // 3) 핵심 가치/특징 — 메모의 features만 사용 (없으면 스펙에서 유도)
  const feats = m.features.length ? m.features : m.specs.slice(0, 3).map(s => `${s.k}: ${s.v}`);
  sections.push({
    type: 'features',
    dept: '기획부',
    title: '그래서 이렇게 준비했습니다',
    items: feats.slice(0, 5).map((f, i) => ({ no: i + 1, text: f })),
  });

  // 3-2) 비교표 — 셀러가 준 사실 비교만 ("항목 | 우리 | 일반"). 경쟁사 비방 금지, 사실 비교만.
  if (m.compare.length) {
    sections.push({ type: 'compare', dept: '기획부', title: '이런 점이 다릅니다', rows: m.compare });
  }

  // 4) 상세 스펙표 — 사실 그대로 (스펙부)
  if (m.specs.length) {
    sections.push({ type: 'spec', dept: '스펙부', title: '상세 정보', rows: m.specs });
  }

  // 5) 혜택/구성 — 가격·구성·혜택 (있을 때만)
  if (m.benefit || m.price) {
    sections.push({
      type: 'offer', dept: '기획부', title: '구성 및 혜택',
      price: m.price, benefit: m.benefit || '',
    });
  }

  // 6) 신뢰/후기 영역 — 가짜 후기 금지. '후기 자리'만 안내하고 실제 후기는 셀러가 채우도록.
  sections.push({
    type: 'trust', dept: '신뢰부',
    title: '고객님께 드리는 약속',
    note: '※ 후기 영역은 실제 구매 후기로만 채우세요. 없는 후기를 지어내면 표시광고법 위반입니다.',
    promises: ['정품·검수 후 발송', '문의 빠른 응대', '교환·환불 규정 준수'],
  });

  // 7) 배송/교환/환불 — 전자상거래법상 필수 고지 (신뢰부)
  sections.push({
    type: 'policy', dept: '신뢰부',
    title: '배송 · 교환 · 환불 안내',
    shipping: m.shipping || '결제 확인 후 1~3영업일 내 발송 (주말·공휴일 제외)',
    exchange: m.exchange || '상품 수령 후 7일 이내 교환·환불 가능 (단순 변심 시 왕복 배송비 구매자 부담, 전자상거래법 준수)',
  });

  // 8) CTA — 구매 유도 (사실적)
  sections.push({ type: 'cta', dept: '기획부', text: m.cta || `지금 ${m.product} 만나보세요` });

  return { product: m.product, sections, deptSummary: summarizeDepts(sections) };
}

function normalize(memo) {
  const s = (v) => String(v == null ? '' : v).trim();
  const arr = (v) => Array.isArray(v) ? v.map(s).filter(Boolean) : s(v) ? s(v).split(/\n|,/).map(s).filter(Boolean) : [];
  const specs = Array.isArray(memo.specs)
    ? memo.specs.map(x => ({ k: s(x.k || x.key), v: s(x.v || x.value) })).filter(x => x.k && x.v)
    : arr(memo.specs).map(line => { const [k, ...rest] = line.split(/[:：]/); return { k: s(k), v: s(rest.join(':')) }; }).filter(x => x.k && x.v);
  // 비교표: "항목 | 우리 | 일반" 또는 배열 [{point,ours,others}]
  const compare = Array.isArray(memo.compare)
    ? memo.compare.map(x => ({ point: s(x.point), ours: s(x.ours), others: s(x.others) })).filter(x => x.point)
    : arr(memo.compare).map(line => { const p = line.split('|').map(s); return { point: p[0] || '', ours: p[1] || '', others: p[2] || '' }; }).filter(x => x.point);
  return {
    product: s(memo.product) || '상품',
    category: s(memo.category),
    price: s(memo.price),
    target: s(memo.target),
    headline: s(memo.headline),
    sub: s(memo.sub),
    benefit: s(memo.benefit),
    cta: s(memo.cta),
    shipping: s(memo.shipping),
    exchange: s(memo.exchange),
    features: arr(memo.features),
    pains: arr(memo.pains),
    compare,
    specs,
  };
}

function defaultHeadline(m) {
  if (m.category) return `${m.category}, 이제 ${m.product} 하나로`;
  return `${m.product}, 제대로 골랐습니다`;
}

const PAINS = {
  '가전': ['매번 관리가 번거로우셨죠?', '전기세 걱정되셨나요?', '설치가 복잡할까 망설이셨나요?'],
  '패션': ['핏이 애매해서 반품한 적 있으셨죠?', '소재가 저렴해 보일까 걱정되셨나요?', '어디에 입어야 할지 고민되셨나요?'],
  '뷰티': ['피부에 맞을지 걱정되셨죠?', '효과가 있을지 반신반의하셨나요?', '성분이 안전한지 궁금하셨나요?'],
  '식품': ['맛이 없을까 망설이셨죠?', '보관이 번거로우셨나요?', '원산지가 궁금하셨나요?'],
  '생활': ['공간만 차지할까 걱정되셨죠?', '내구성이 약할까 망설이셨나요?', '실사용이 편할지 궁금하셨나요?'],
  '육아': ['안전할지 가장 걱정되셨죠?', '오래 쓸 수 있을지 고민되셨나요?', '세척이 번거로울까 망설이셨나요?'],
};
function categoryPains(cat) {
  for (const key of Object.keys(PAINS)) if (cat.includes(key)) return PAINS[key];
  return ['가격만 보고 골랐다 후회하신 적 있으셨죠?', '품질이 사진과 다를까 걱정되셨나요?', '어떤 걸 골라야 할지 막막하셨나요?'];
}

function summarizeDepts(sections) {
  const by = {};
  for (const s of sections) by[s.dept] = (by[s.dept] || 0) + 1;
  return by;
}

// 카피부 폴백 — AI 없이 쓰는 기본 헤드라인 후보 (결정론). AI 키가 있으면 copy.js가 대체.
export function templateHeadlines(memo) {
  const m = normalize(memo);
  const p = m.product, t = m.target || '고객님';
  return [
    `${p}, 왜 다들 재구매할까요?`,
    m.category ? `${m.category} 고민 끝 — ${p}` : `${p}, 써보면 압니다`,
    `${t}이라면 놓치지 마세요, ${p}`,
    `가격은 합리적으로, 품질은 타협 없이 — ${p}`,
  ];
}
