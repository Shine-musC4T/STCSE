// Read only the public menu. Never forward credentials from the guide's Notion integration.
export const menuSource = 'https://fern-magic-bde.notion.site/21e45244ac0a80fdb02ad064ce75d674';

function parseBoard(markdown) {
  // Notion's public board lists all column names and counts before the cards.
  const lines = markdown.split('\n').map(line => line.trim()).filter(Boolean);
  const firstCard = lines.findIndex(line => line.startsWith('['));
  const start = lines.findIndex(line => /^\d+$/.test(line)) - 1;
  if (start < 0 || firstCard <= start || (firstCard - start) % 2) throw Error('매장 목록 확인 필요');
  const cards = lines.slice(firstCard).filter(line => line !== 'Board' && line !== '보드').map(line => {
    const match = line.match(/^\[(.{1,90}?)\s+₩([1-9]\d{0,2}(?:,\d{3})+)\]\(https:\/\/fern-magic-bde\.notion\.site\/[^\s)]+\)$/);
    if (!match) throw Error('메뉴명 또는 가격 확인 필요');
    const name = match[1].replace('매운찜닭매운찜닭','매운찜닭').replace('소금삽겹','소금삼겹');
    return {name, price:Number(match[2].replaceAll(',',''))};
  });
  let offset = 0;
  const shops = [];
  for (let i = start; i < firstCard; i += 2) {
    const count = Number(lines[i+1]);
    if (!Number.isInteger(count) || count < 1 || count > 100 || lines[i].length > 35) throw Error('매장별 수량 확인 필요');
    shops.push({name:lines[i], dishes:cards.slice(offset,offset+count)});
    offset += count;
  }
  if (offset !== cards.length) throw Error('매장별 메뉴 수 불일치');
  return shops;
}

export function parseMenu(markdown) {
  const sections = markdown.split(/^##\s+ST:\s*(Table|Dining)\s+메뉴판\s*$/gmi);
  if (sections.length !== 5 || sections[1].toLowerCase() !== 'table' || sections[3].toLowerCase() !== 'dining') {
    throw Error('학생회관 구분 확인 필요');
  }
  return {table:parseBoard(sections[2]), dining:parseBoard(sections[4])};
}

export async function readStudentMenu() {
  try {
    const response = await fetch('https://r.jina.ai/' + menuSource, {
      signal:AbortSignal.timeout(35000), redirect:'error',
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const halls = parseMenu(await response.text());
    const checked = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul'}).format(new Date());
    console.log('학생회관 메뉴판을 불러왔어요.', checked);
    return {checked, ...halls};
  } catch (error) {
    console.warn('공개 메뉴판을 읽지 못해 저장소의 메뉴판을 사용해요.', error.message);
    return undefined;
  }
}
