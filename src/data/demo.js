import { addDays } from '../domain/dates.js';

export function createDemoData(today) {
  const names = ['그로브', '리프랩', '온유', '모음', '늘봄', '오르다', '새움', '포레', '이음', '초록상자', '다온', '새결'];
  const states = ['관심', '지원 완료', '서류 합격', '면접', '지원 완료', '지원 완료', '지원 완료', '서류 합격', '면접', '관심', '관심', '관심'];
  const roles = ['서비스 운영 인턴', '데이터 분석 인턴', '기획 인턴', '콘텐츠 운영 인턴'];
  const offsets = [1, 4, -2, -5, 5, 7, 8, -3, -7, 2, 3, 0];
  const jobs = names.map((company, i) => ({
    id: `demo-${i + 1}`, company, title: roles[i % 4], region: i % 2 ? '대전' : '전주', employmentType: '인턴',
    sourceUrl: '', deadlineKind: i === 11 ? 'unknown' : 'date', deadline: i === 11 ? '' : addDays(today, offsets[i]),
    status: states[i], notes: '화면 확인을 위한 가상 공고입니다. 실제 채용 공고가 아닙니다.',
    createdAt: `${addDays(today, -i)}T00:00:00.000Z`, history: [],
  }));
  const tasks = [
    { id: 'task-1', jobId: 'demo-1', title: '지원서 최종 확인하고 제출하기', dueDate: today, dueTime: '18:00', completed: false },
    { id: 'task-2', jobId: 'demo-2', title: '자기소개서 마지막 문항 작성하기', dueDate: addDays(today, 1), dueTime: '', completed: false },
    { id: 'task-3', jobId: 'demo-3', title: '인적성 검사 환경과 준비물 확인하기', dueDate: addDays(today, 2), dueTime: '', completed: false },
  ];
  const events = [
    { id: 'event-1', jobId: 'demo-4', title: '온라인 면접', date: addDays(today, 1), time: '14:00', notes: '화상 면접 접속 링크 확인' },
    { id: 'event-2', jobId: 'demo-3', title: '인적성 검사', date: addDays(today, 2), time: '10:00', notes: '신분증과 응시 환경 준비' },
  ];
  return { jobs, tasks, events };
}
