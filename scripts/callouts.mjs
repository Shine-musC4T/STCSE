// Some imported Notion callouts store lists inside the first paragraph.
// The blocks API flattens that paragraph to the label alone. Read the
// missing lines from the same page's Markdown, keeping duplicate labels in order.
const clean = s => s.replace(/<[^>]*>/g,'').replace(/\\([.()~*_-])/g,'$1').replaceAll('**','').trim();
const label = s => clean(s).match(/^(?:[1-3]영역\s*[:：]|푸드코트 종류)/)?.[0].replace(/\s/g,'');
export function fillCallouts(blocks, markdown) {
  const sections = new Map();
  for (const match of markdown.matchAll(/<callout\b[^>]*>([\s\S]*?)<\/callout>/g)) {
    const lines = match[1].split('\n').map(clean).filter(Boolean);
    const index = lines.findIndex(label);
    if (index < 0) continue;
    const key = label(lines[index]);
    if (!sections.has(key)) sections.set(key,[]);
    sections.get(key).push(lines.slice(index+1));
  }
  let added = 0;
  for (const block of blocks) {
    if (block.type !== 'callout') continue;
    const title = block.callout.rich_text.map(s=>s.plain_text).join('').trim();
    const lines = sections.get(label(title))?.shift();
    if (!lines || title.includes('\n') || block.children.length) continue;
    for (const line of lines) {
      const number = /^\d+\.\s+/;
      const type = number.test(line) ? 'numbered_list_item' : 'paragraph';
      block.children.push({type, [type]:{rich_text:[{plain_text:line.replace(number,'')}]}, children:[]});
      added++;
    }
  }
  return added;
}
