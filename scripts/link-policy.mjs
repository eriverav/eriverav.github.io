// Static link policy: external websites and PDF documents open in a separate tab.
// Applied to generated HTML, including Markdown and migrated legacy HTML.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
export function opensNewTab(href) {
  return /^(https?:\/\/|\/\/)/i.test(href) || /\.pdf(?:[?#]|$)/i.test(href);
}
const anchorPattern = /<a\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const attribute = (tag, name) => tag.match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'))?.slice(1).find(v=>v!==undefined);
const removeAttribute = (tag, name) => tag.replace(new RegExp('\\s'+name+'\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s>]+)','gi'),'');
export function applyLinkPolicy(html) {
  return html.replace(anchorPattern, tag => {
    const href = attribute(tag,'href');
    if (!href || !opensNewTab(href)) return tag;
    const rel = new Set((attribute(tag,'rel') || '').split(/\s+/).filter(Boolean).filter(v=>v!=='opener'));
    rel.add('noopener'); rel.add('noreferrer');
    return removeAttribute(removeAttribute(tag,'target'),'rel').replace(/>$/, ` target="_blank" rel="${[...rel].join(' ')}">`);
  });
}
export async function updateBuiltLinks(dir) {
  for (const entry of await readdir(dir,{withFileTypes:true})) {
    const file = path.join(dir,entry.name);
    if (entry.isDirectory()) await updateBuiltLinks(file);
    else if (file.endsWith('.html')) {
      const html = await readFile(file,'utf8');
      await writeFile(file,applyLinkPolicy(html));
    }
  }
}
