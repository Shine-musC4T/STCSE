import fallback from './fallback.json';
import archive from './archive.json';
import savedMenu from './menu.json';
import {menuSource} from '../../scripts/student-menu.mjs';
import sanitize from 'sanitize-html';

type Guide = typeof fallback & { menu?: typeof savedMenu };
type Archive = typeof archive;
export type Article = Archive['items'][number];
const snapshots = import.meta.glob<{default: Guide}>('./notion.generated.json', {eager: true});
const collections = import.meta.glob<{default: Archive}>('./archive.generated.json', {eager: true});
export const guide: Guide = snapshots['./notion.generated.json']?.default ?? fallback;
export const studentMenu = guide.menu ?? savedMenu;
export const {items, dates} = collections['./archive.generated.json']?.default ?? archive;
export const registrationUrl = 'https://for-s.seoultech.ac.kr/view/login.jsp';
export const academicCalendar = 'https://www.seoultech.ac.kr/life/sch/common/?typ=3';
export const academicNotices = 'https://www.seoultech.ac.kr/service/info/matters/';
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const page = (path = '') => `${base}/${path}`;
export const articleUrl = (slug: string) => page(slug === 'registration' ? 'registration/' : 'guide/' + slug + '/');
export const menuUrl = articleUrl('meals') + 'menu/';
const menuPageId = new URL(menuSource).pathname.slice(1);

const site = new URL(import.meta.env.SITE || 'http://localhost');

// Resolve the target at build time for both Astro links and synced Notion HTML.
export function linkProps(href: string): Record<string, string> {
  if (!URL.canParse(href, site)) return {href};
  const url = new URL(href, site);
  if ((url.protocol === 'https:' || url.protocol === 'http:') && url.origin !== site.origin) {
    return {href, target: '_blank', rel: 'noopener noreferrer'};
  }
  return {href};
}

export type OutlineItem = { id: string; text: string; children: OutlineItem[] };

export function renderArticle(article: Article) {
  const source = article.html.replaceAll('SYNCED/',page('synced/')).replaceAll('MEDIA/',page('guide/')).replaceAll('HOME#',page('#'));
  const headings: OutlineItem[] = [];
  const parents: {level: number; chapter: number; item: OutlineItem}[] = [];
  let headingCount = 0;
  const html = sanitize(source, {
    allowedTags: [...sanitize.defaults.allowedTags,'img','details','summary','s','u'],
    allowedAttributes: {
      '*': ['data-color'], div: ['class'], a: ['href','target','rel'], img: ['src','alt','loading'], details: ['open'],
    },
    allowedClasses: {div: ['column','columns','callout']},
    allowedSchemes: ['https','http','mailto','tel'],
    allowProtocolRelative: false,
    transformTags: {
      img: sanitize.simpleTransform('img', {loading:'lazy'}),
      a(tagName, attrs) {
        delete attrs.target;
        delete attrs.rel;
        // Notion rewrites the public food board's URL to app.notion.com when synced.
        if (article.slug === 'meals' && attrs.href?.includes(menuPageId)) {
          attrs.href = menuUrl;
        }
        if (attrs.href) Object.assign(attrs, linkProps(attrs.href));
        return {tagName, attribs: attrs};
      },
    },
  }).replace(/<h([123])(.*?)>([\s\S]*?)<\/h\1>/g, (_,level,attrs,body) => {
    // Only simplify decorative emoji in heading text. Preserve numbered steps and source markup.
    body = body.replace(/(^|>)([^<]+)/gu, (_: string, prefix: string, text: string) =>
      prefix + text.replace(/\p{Extended_Pictographic}[\uFE0F\u200D\p{Emoji_Modifier}]*/gu, '')
    );
    const id = 'section-' + (++headingCount);
    const text = body.replace(/<[^>]*>/g,'').replaceAll('&amp;','&').trim();
    const rank = Number(level);
    while (parents.length && parents.at(-1)!.level >= rank) parents.pop();
    // Some consecutive chapters (e.g. study spaces 1. and 2.) use different Notion heading sizes.
    const chapter = Number(text.match(/^(\d{1,2})\.\s/)?.[1]);
    if (Number.isFinite(chapter)) {
      const previous = parents.findLastIndex(parent => parent.chapter === chapter - 1);
      if (previous >= 0) parents.length = previous;
    }
    const item: OutlineItem = {id, text, children: []};
    (parents.at(-1)?.item.children ?? headings).push(item);
    parents.push({level: rank, chapter, item});
    const tag = 'h' + (rank + 1);
    return `<${tag} id="${id}"${attrs}>${body}</${tag}>`;
  });
  return {html, headings, headingCount};
}
