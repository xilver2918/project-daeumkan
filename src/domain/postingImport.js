import { validDate } from './dates.js';
import { normalizeUrl } from './jobs.js';

export const IMPORT_LIMIT = 20000;
const labels = {
  회사명: 'company', 기업명: 'company', 기관명: 'company', 채용기관: 'company', 모집기관: 'company',
  공고명: 'title', 공고제목: 'title', 채용공고명: 'title', 모집분야: 'title', 채용분야: 'title', 직무: 'title',
  근무지역: 'region', 근무지: 'region', 채용형태: 'employmentType', 고용형태: 'employmentType', 채용유형: 'employmentType',
  마감일: 'deadline', 접수마감일: 'deadline', 지원마감일: 'deadline', 접수기간: 'deadline', 지원기간: 'deadline',
  원문링크: 'sourceUrl', 공고링크: 'sourceUrl',
};
const names = { company: '회사·기관명', title: '공고명·직무', region: '근무 지역', employmentType: '채용 형태', deadline: '접수 마감', sourceUrl: '원문 링크' };

function deadlinePatch(value) {
  const recurring = /상시/.test(value), filled = /채용\s*시\s*마감/.test(value);
  if (recurring || filled) {
    if ((recurring && filled) || /\d{4}/.test(value)) throw new Error('마감 유형과 날짜가 함께 있어 직접 확인해주세요.');
    return { deadlineKind: filled ? 'filled' : 'rolling', deadline: '' };
  }
  const segments = value.split(/[~∼〜–—]|부터|\s+-\s+/u);
  const end = segments.at(-1);
  const dates = [...end.matchAll(/(?<!\d)(\d{4})\s*(?:[./-]|년)\s*(\d{1,2})\s*(?:[./-]|월)\s*(\d{1,2})\s*일?(?!\d)/gu)];
  if (dates.length !== 1) throw new Error('연도를 포함한 마감 날짜를 하나로 확인할 수 없어요.');
  const [, year, month, day] = dates[0];
  const deadline = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  if (!validDate(deadline)) throw new Error('실제로 존재하는 날짜인지 확인해주세요.');
  return { deadlineKind: 'date', deadline };
}

function parseValue(key, value) {
  if (key === 'deadline') return deadlinePatch(value);
  if (key === 'employmentType') {
    const types = ['인턴', '신입', '계약직', '현장실습', '기타'].filter((type) => value.includes(type));
    if (types.length !== 1) throw new Error('지원할 채용 형태를 직접 선택해주세요.');
    return { employmentType: types[0] };
  }
  if (key === 'sourceUrl') {
    const sourceUrl = normalizeUrl(value);
    if (!sourceUrl || sourceUrl.length > 2048) throw new Error('올바른 원문 링크를 확인해주세요.');
    return { sourceUrl };
  }
  const limit = key === 'title' ? 120 : 80;
  if (!value || value.length > limit) throw new Error(`${limit}자 이내의 값을 확인해주세요.`);
  return { [key]: value };
}

export function importValueLabel(key, value) {
  if (key === 'deadline') return value.deadlineKind === 'date' ? value.deadline
    : value.deadlineKind === 'rolling' ? '상시 채용' : value.deadlineKind === 'filled' ? '채용 시 마감' : '마감일 미확인';
  return value[key] || '미입력';
}

export function extractPosting(input) {
  if (typeof input !== 'string' || !input.trim()) return { candidates: [], warnings: ['공고 본문을 먼저 붙여넣어주세요.'] };
  if (input.length > IMPORT_LIMIT) return { candidates: [], warnings: ['본문은 20,000자 이내로 입력해주세요.'] };
  const groups = new Map(), warnings = [];
  for (const raw of input.normalize('NFKC').split(/\r?\n/)) {
    const match = raw.match(/^\s*(?:[•·*-]\s*)?([^:]{1,20})\s*:\s*(.*?)\s*$/u);
    if (!match) continue;
    const label = match[1].replace(/\s/g, '');
    if (!Object.hasOwn(labels, label)) continue;
    const key = labels[label];
    const group = groups.get(key) ?? { values: new Map(), failed: false };
    try {
      const patch = parseValue(key, match[2].trim());
      group.values.set(JSON.stringify(patch), { key, label: names[key], patch, evidence: raw.trim() });
      if (key === 'deadline' && /\d{1,2}\s*[:시]\s*\d{1,2}/.test(match[2])) warnings.push('접수 마감은 날짜만 채워요. 정확한 마감 시각은 원문에서 확인해주세요.');
    } catch (error) { group.failed = true; warnings.push(`${names[key]}: ${error.message}`); }
    groups.set(key, group);
  }
  const candidates = [];
  for (const [key, group] of groups) {
    if (!group.failed && group.values.size === 1) candidates.push(group.values.values().next().value);
    else if (group.values.size > 1 || (group.failed && group.values.size)) warnings.push(`${names[key]} 후보가 여러 개이거나 서로 달라 직접 확인해주세요.`);
  }
  if (!candidates.length) warnings.push('확실한 항목을 찾지 못했어요. ‘회사명: 내용’처럼 표시된 항목을 확인하거나 직접 입력해주세요.');
  return { candidates, warnings: [...new Set(warnings)] };
}
