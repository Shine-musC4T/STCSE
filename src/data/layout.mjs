import defaults from './layout.json';

export const sectionNames = {
  events: '학생회 행사',
  life: '대학 생활',
  tips: '꿀팁 게시판',
  clubs: '과동아리',
};

export const groups = {
  events: '즐거운 학생회 주관 행사',
  life: '슬기로운 서울과기대 생활',
  tips: '선배가 알려주는 꿀팁 게시판',
  clubs: '컴퓨터공학과 동아리(과동아리)',
};

export const widgets = {
  welcome: '인사말',
  school: '학교 링크',
  council: '학생회 링크',
  registration: '수강신청 안내',
  calendar: '일정 한 눈에 보기',
  ...groups,
  history: '가이드북 하단 문구',
};

export function validateLayout(value) {
  if (!Array.isArray(value)) throw new Error('위젯 구성이 올바르지 않아요.');
  const seen = new Set();
  const layout = value.map(({id, width, visible}) => {
    if (!Object.hasOwn(widgets,id) || seen.has(id) ||
        !['quarter','third','half','full'].includes(width) || typeof visible !== 'boolean') {
      throw new Error('위젯 설정을 확인해 주세요.');
    }
    seen.add(id);
    return {id,width,visible};
  });
  return [...layout, ...defaults.filter(item => !seen.has(item.id))];
}
