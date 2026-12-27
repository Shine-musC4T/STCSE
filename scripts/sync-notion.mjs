import { readFile, writeFile, rename } from 'node:fs/promises';
import { fillCallouts } from './callouts.mjs';
import { readStudentMenu } from './student-menu.mjs';

const fallback = JSON.parse(await readFile(new URL('../src/data/fallback.json', import.meta.url), 'utf8'));
const destination = new URL('../src/data/notion.generated.json', import.meta.url);
const token = process.env.NOTION_TOKEN?.trim();
const homeId = process.env.NOTION_HOME_ID || '0eb77be7-ed3e-8288-bed3-81ce16a17391';
const courseId = process.env.NOTION_REGISTRATION_ID || '9f877be7-ed3e-83c6-86f1-81355ad72559';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const initial = JSON.parse(await readFile(new URL('../src/data/archive.json', import.meta.url), 'utf8'));
const collections = {
  calendar: '1e977be7-ed3e-8243-b094-87b48797b571',
  events: 'dcb77be7-ed3e-82fb-ac5e-87cb292517a0',
  life: '18577be7-ed3e-8318-b3d9-875556a59d8f',
  tips: '3a777be7-ed3e-8269-9a31-07f3fb7b4fc4',
  clubs: '83a77be7-ed3e-82d4-a312-072f37ebc879',
};

async function notion(path, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await pause(350);
    const response = await fetch('https://api.notion.com/v1/' + path, {
      method: body ? 'POST' : 'GET',
      body: body && JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
        'Notion-Version': path.endsWith('/markdown') ? '2026-03-11' : '2025-09-03',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return response.json();
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      const retry = Number(response.headers.get('retry-after')) || 2 ** attempt;
      await pause(Math.min(retry, 30) * 1000);
      continue;
    }
    throw new Error(`Notion API 오류 (${response.status}). 페이지 연결 및 읽기 권한을 확인해 주세요.`);
  }
}

async function children(id, depth = 0) {
  if (depth > 8) throw new Error('노션 블록이 너무 깊게 중첩됐어요.');
  const blocks = [];
  let cursor = '';
  do {
    const response = await notion(`blocks/${id}/children?page_size=100${cursor ? '&start_cursor=' + encodeURIComponent(cursor) : ''}`);
    for (const block of response.results) {
      const nested = block.has_children && !['child_database', 'child_page', 'unsupported', 'link_to_page'].includes(block.type);
      blocks.push({...block, children: nested ? await children(block.id, depth + 1) : []});
    }
    cursor = response.has_more ? response.next_cursor : '';
    if (response.has_more && !cursor) throw new Error('노션 응답에 다음 페이지 정보가 없어요.');
  } while (cursor);
  return blocks;
}

const blockData = block => block[block.type] ?? {};
const richText = block => blockData(block).rich_text ?? [];
const plain = spans => spans.map(span => span.plain_text ?? span.text?.content ?? '').join('').trim();
const text = block => plain(richText(block));
const heading = block => block.type.startsWith('heading_');
const tidyTitle = value => value.replace(/^[^\p{L}\p{N}]+/u, '').trim();
const flatten = blocks => blocks.flatMap(block => [block, ...flatten(block.children)]);

function pageTitle(notionalPage) {
  return plain(notionalPage.title ?? Object.values(notionalPage.properties ?? {}).find(value => value.type === 'title')?.title ?? []);
}

function httpUrl(value) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function links(block) {
  const candidates = richText(block).map(span => ({ label: plain([span]), url: httpUrl(span.href ?? span.text?.link?.url) }));
  const url = httpUrl(blockData(block).url);
  if (['bookmark', 'link_preview'].includes(block.type) && url) {
    candidates.push({label: plain(blockData(block).caption ?? []) || new URL(url).hostname, url});
  }
  return candidates.filter(item => item.label && item.url);
}

function linkGroup(callout, defaults) {
  const all = flatten(callout.children);
  const title = tidyTitle(text(all.find(heading) ?? callout)) || defaults.title;
  const directLinks = all.flatMap(links);
  if (!directLinks.length) {
    // Notion exposes button IDs but not their actions. Keep only buttons still in the callout.
    if (defaults.links.every(link => link.buttonId)) {
      const byId = new Map(defaults.links.map(link => [link.buttonId, link]));
      const present = all.map(block => byId.get(compact(block.id))).filter(Boolean);
      return {title, links: present};
    }
    console.log(`${defaults.title}: 노션 버튼 대신 초기 링크를 사용해요. 동기화하려면 텍스트 링크로 바꿔 주세요.`);
    return {title, links: defaults.links};
  }
  return {title, links: [...new Map(directLinks.map(item => [item.url, item])).values()]};
}

function homeCredit(top) {
  const lastColumns = top.findLastIndex(block => block.type === 'column_list');
  const divider = top.findLastIndex(block => block.type === 'divider');
  if (divider <= lastColumns) return '';
  // Only the credit paragraph belongs to the public footer.
  const first = top.slice(divider + 1).find(block => block.type !== 'paragraph' || text(block));
  return first?.type === 'paragraph' ? text(first) : '';
}

const compact = id => id.replaceAll('-', '');
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const color = value => value && value !== 'default' ? ' data-color="' + escape(value.replace('_background','_bg')) + '"' : '';

async function rows(id) {
  const result = [];
  let cursor;
  do {
    const data = await notion('data_sources/' + id + '/query', {page_size:100,start_cursor:cursor});
    result.push(...data.results);
    cursor = data.has_more ? data.next_cursor : null;
    if (data.has_more && !cursor) throw new Error('데이터베이스 페이지를 끝까지 읽지 못했어요.');
  } while (cursor);
  if (!result.length) throw new Error('가이드북 데이터베이스가 비어 있어요. 노션 연결을 확인해 주세요.');
  return result;
}

function rich(spans = []) {
  return spans.map(span => {
    let result = escape(span.plain_text ?? '').replaceAll('\n','<br>');
    const a = span.annotations ?? {};
    for (const [field, tag] of Object.entries({bold:'b',italic:'i',underline:'u',strikethrough:'s',code:'code'})) {
      if (a[field]) result = '<'+tag+'>'+result+'</'+tag+'>';
    }
    if (color(a.color)) result = '<span'+color(a.color)+'>'+result+'</span>';
    if (span.mention?.database?.id && compact(span.mention.database.id)==='9c677be7ed3e822fa941018165fb5cd9') {
      return '<a href="HOME#events">'+result+'</a>';
    }
    const href = (span.href ?? span.text?.link?.url)?.replace(
      /^https:\/\/teamcrazyperformance\.com\/announcement%EB%A5%BC$/i,
      'https://teamcrazyperformance.com/announcement'
    );
    if (httpUrl(href) || href?.startsWith('mailto:')) return '<a href="'+escape(href)+'">'+result+'</a>';
    return result;
  }).join('');
}

async function media(data, name) {
  // Keep the EC terrace photo and its full-size link redacted across Notion syncs.
  if (name === '64e77be7ed3e837d88ee01d2cd771d69') return 'MEDIA/ec-terrace.webp';
  if (data.type === 'external') return httpUrl(data.external.url);
  const url = new URL(data.file.url);
  if (url.protocol !== 'https:' || !/(^|\.)(amazonaws\.com|notion\.so|notionusercontent\.com)$/.test(url.hostname)) {
    throw new Error('노션 첨부 이미지 주소를 확인해 주세요.');
  }
  const response = await fetch(url, {redirect:'error',signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error('노션 이미지를 다운로드할 수 없어요.');
  const {default:sharp} = await import('sharp');
  const {mkdir} = await import('node:fs/promises');
  await mkdir('public/synced',{recursive:true});
  await sharp(Buffer.from(await response.arrayBuffer())).rotate().webp({quality:91}).toFile('public/synced/'+name+'.webp');
  return 'SYNCED/'+name+'.webp';
}

async function render(blocks) {
  let html = '';
  let list = '';
  for (const block of blocks) {
    const data = blockData(block);
    const type = block.type;
    const value = rich(data.rich_text);
    const attr = color(data.color);
    const content = await render(block.children);
    const tag = {bulleted_list_item:'ul',numbered_list_item:'ol'}[type] ?? '';
    if (tag !== list) {
      if (list) html += '</'+list+'>';
      if (tag) html += '<'+tag+'>';
      list = tag;
    }
    if (list) {
      html += '<li'+attr+'>'+value+content+'</li>';
    } else if (heading(block)) {
      const level = type.at(-1);
      html += '<h'+level+attr+'>'+value+'</h'+level+'>'+content;
    } else if (type === 'image') {
      const src = await media(data,compact(block.id));
      if (!src) throw new Error('이미지 주소가 비어 있어요.');
      const caption = rich(data.caption);
      html += '<figure><a href="'+escape(src)+'"><img src="'+escape(src)+'" alt="'+escape(plain(data.caption)||'가이드북 이미지')+'"></a>'+
        (caption ? '<figcaption>'+caption+'</figcaption>' : '')+'</figure>';
    } else if (type === 'toggle') {
      html += '<details open><summary>'+value+'</summary>'+content+'</details>';
    } else if (['column','column_list','callout'].includes(type)) {
      const cls = type === 'column_list' ? 'columns' : type;
      html += '<div class="'+cls+'"'+attr+'>'+escape(data.icon?.emoji ?? '')+value+content+'</div>';
    } else if (type === 'table_row') {
      html += '<tr>'+data.cells.map(cell=>'<td>'+rich(cell)+'</td>').join('')+'</tr>';
    } else if (type === 'table') {
      html += '<table>'+content+'</table>';
    } else if (type === 'divider') {
      html += '<hr>';
    } else if (type === 'quote') {
      html += '<blockquote'+attr+'>'+value+content+'</blockquote>';
    } else if (httpUrl(data.url)) {
      html += '<a href="'+escape(data.url)+'">'+(rich(data.caption)||escape(data.url))+'</a>';
    } else if (block.id && compact(block.id) === '62477be7ed3e8291853c81c510ae7479') {
      html += '<a href="https://www.seoultech.ac.kr/life/student/organ/club">중앙 동아리 안내</a>';
    } else {
      html += (value ? '<p'+attr+'>'+value+'</p>' : '')+content;
    }
  }
  return html+(list ? '</'+list+'>' : '');
}

async function readArchive() {
  const items = [];
  const dates = [];
  const order = initial.items.map(item=>item.id);
  for (const [group,source] of Object.entries(collections)) {
    const sourceId = process.env['NOTION_'+group.toUpperCase()+'_SOURCE'] || source;
    if (!/^[0-9a-f-]{32,36}$/i.test(sourceId)) throw new Error('노션 데이터 소스 ID를 확인해 주세요.');
    const records = await rows(sourceId);
    for (const record of records) {
      const id = compact(record.id);
      if (group === 'calendar') {
        const date = record.properties.날짜?.date;
        if (!date) continue;
        dates.push({id,title:pageTitle(record),start:date.start.slice(0,10),end:(date.end||date.start).slice(0,10),
          tags:(record.properties.분류?.multi_select ?? []).map(tag=>tag.name)});
        continue;
      }
      const old = initial.items.find(item=>item.id===id);
      const slug = id===compact(courseId) ? 'registration' : old?.slug || id;
      const title = pageTitle(record);
      const blocks = await children(record.id);
      if (slug === 'meals' || slug === 'classes') {
        const source = await notion('pages/'+record.id+'/markdown');
        if (source.truncated) throw new Error('목록 원문이 잘렸어요.');
        console.log(slug, '추가로 읽은 항목', fillCallouts(flatten(blocks),source.markdown));
      }
      const html = await render(blocks);
      if (!html && old?.html) throw new Error('기존 안내문이 비어 있어요. 노션 읽기 권한을 확인해 주세요.');
      const icon = record.icon?.emoji || old?.icon || (group==='clubs'?title:'📌');
      const cover = record.cover ? await media(record.cover,'cover-'+id) : undefined;
      items.push({id,slug,group,title,icon,cover,html});
    }
  }
  const rank = id => order.includes(id) ? order.indexOf(id) : order.length;
  items.sort((a,b)=>rank(a.id)-rank(b.id));
  dates.sort((a,b)=>a.start.localeCompare(b.start));
  if (!dates.length || items.filter(x=>x.slug==='registration').length!==1) {
    throw new Error('수강신청 페이지와 일정 데이터베이스를 확인해 주세요.');
  }
  return {items,dates};
}

async function sync() {
  if (!token) {
    if (process.env.NOTION_REQUIRED === 'true') throw new Error('NOTION_TOKEN 저장소 Secret이 필요해요.');
    console.log('노션에서 가져온 저장소 버전으로 빌드해요.');
    return;
  }
  for (const id of [homeId, courseId]) {
    if (!/^[a-f0-9-]{32,36}$/i.test(id)) throw new Error('페이지 ID를 확인해 주세요.');
  }
  const homePage = await notion('pages/'+homeId);
  const top = await children(homeId);
  const panels = top.find(b=>b.type==='column_list')?.children.map(column=>column.children.find(b=>b.type==='callout'));
  if (panels?.length!==3 || panels.some(p=>!p)) throw new Error('홈 첫 세 열의 콜아웃을 확인해 주세요.');
  const [welcome, school, council] = panels;
  const body = flatten(welcome.children).map(text).filter(s=>s && tidyTitle(s)!=='인사말').join('\n\n');
  if (!body) throw new Error('인사말이 비어 있어요.');
  const [archive, menu] = await Promise.all([readArchive(), readStudentMenu()]);
  const output = {
    menu,
    welcome: {title:pageTitle(homePage)||fallback.welcome.title,body},
    credit: homeCredit(top),
    registration: {...fallback.registration},
    school:linkGroup(school,fallback.school),
    council:linkGroup(council,fallback.council),
  };
  const course = archive.items.find(item=>item.slug==='registration');
  const schedule = course.html.match(/<h[12][^>]*>신입생 수강신청 일정<\/h[12]>\s*<p>([^<]+)<\/p>(?:\s*<p>([^<]+)<\/p>)?/);
  if (schedule) {
    output.registration.schedule = schedule[1];
    output.registration.scheduleNote = schedule[2] || '신·편입생 수강신청 · 노션 안내 기준';
  }
  const archiveFile = new URL('archive.generated.json',destination);
  for (const [file,value] of [[archiveFile,archive],[destination,output]]) {
    const next = new URL(file.href+'.next');
    await writeFile(next,JSON.stringify(value,null,2)+'\n');
    await rename(next,file);
  }
  console.log('안내문 '+archive.items.length+'개와 일정 '+archive.dates.length+'건을 갱신했어요.');
}

sync().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
