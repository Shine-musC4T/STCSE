import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMenu, readStudentMenu} from './student-menu.mjs';

const board = `## ST: Table 메뉴판
Board
카레
1
밥
1
[카레 ₩6,900](https://fern-magic-bde.notion.site/example1)
[덮밥 ₩3,500](https://fern-magic-bde.notion.site/example2)
## ST: Dining 메뉴판
Board
카레
1
[카레 ₩6,500](https://fern-magic-bde.notion.site/example3)
Board`;

test('학생회관별로 가격과 매장 경계를 유지한다', () => {
  const {table, dining} = parseMenu(board);
  assert.equal(table[0].dishes[0].price, 6900);
  assert.equal(dining[0].dishes[0].price, 6500);
  assert.deepEqual(table[1], {name:'밥', dishes:[{name:'덮밥', price:3500}]});
});

test('일부 메뉴나 학생회관이 빠진 응답을 게시하지 않는다', () => {
  assert.throws(() => parseMenu(board.replace('밥\n1','밥\n2')));
  assert.throws(() => parseMenu(board.split('## ST: Dining')[0]));
  assert.throws(() => parseMenu(board.replace('₩6,500','판매 중지')));
});

test('공개 메뉴 요청에 인증 정보를 보내지 않고 오류 시 저장본을 사용한다', async t => {
  const fetch = t.mock.method(globalThis,'fetch',async () => new Response('',{status:503}));
  assert.equal(await readStudentMenu(), undefined);
  const [url,options] = fetch.mock.calls[0].arguments;
  assert.ok(url.startsWith('https://r.jina.ai/https://fern-magic-bde.notion.site/'));
  assert.equal(options.headers, undefined);
});
