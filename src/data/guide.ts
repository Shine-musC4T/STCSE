import fallback from './fallback.json';
import archive from './archive.json';
import sanitize from 'sanitize-html';

type Guide = typeof fallback;
type Archive = typeof archive;
export type Article = Archive['items'][number];
const snapshots = import.meta.glob<{default: Guide}>('./notion.generated.json', {eager: true});
const collections = import.meta.glob<{default: Archive}>('./archive.generated.json', {eager: true});
export const guide = snapshots['./notion.generated.json']?.default ?? fallback;
export const {items, dates} = collections['./archive.generated.json']?.default ?? archive;
export const registrationUrl = 'https://for-s.seoultech.ac.kr/view/login.jsp';
export const academicCalendar = 'https://www.seoultech.ac.kr/life/sch/common/?typ=3';
export const academicNotices = 'https://www.seoultech.ac.kr/service/info/matters/';
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const page = (path = '') => `${base}/${path}`;
export const articleUrl = (slug: string) => page(slug === 'registration' ? 'registration/' : 'guide/' + slug + '/');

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

export function renderArticle(article: Article) {
  const source = article.html.replaceAll('SYNCED/',page('synced/')).replaceAll('MEDIA/',page('guide/')).replaceAll('HOME#',page('#'));
  const headings: {text:string; id:string}[] = [];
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
        if (attrs.href) Object.assign(attrs, linkProps(attrs.href));
        return {tagName, attribs: attrs};
      },
    },
  }).replace(/<h([123])(.*?)>([\s\S]*?)<\/h\1>/g, (_,level,attrs,body) => {
    // Only simplify decorative emoji in heading text. Preserve numbered steps and source markup.
    body = body.replace(/(^|>)([^<]+)/gu, (_: string, prefix: string, text: string) =>
      prefix + text.replace(/\p{Extended_Pictographic}[\uFE0F\u200D\p{Emoji_Modifier}]*/gu, '')
    );
    const id = 'section-' + (headings.length + 1);
    headings.push({id,text:body.replace(/<[^>]*>/g,'').replaceAll('&amp;','&').trim()});
    const tag = 'h' + (Number(level) + 1);
    return `<${tag} id="${id}"${attrs}>${body}</${tag}>`;
  });
  return {html,headings};
}
