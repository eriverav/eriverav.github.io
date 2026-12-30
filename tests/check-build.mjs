// Verify paths and anchors in the deployable build and the offline preview.
import {readdir,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {opensNewTab} from '../scripts/link-policy.mjs';
const root=process.cwd();
async function walk(dir){let files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())files.push(...await walk(p));else if(p.endsWith('.html'))files.push(p)}return files}
let count=0, errors=[];
for(const folder of ['dist','preview']){
 const base=path.join(root,folder);
 for(const file of await walk(base)){
  count++;
  const content=await readFile(file,'utf8');
  for (const [tag] of content.matchAll(/<a\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const href=tag.match(/\bhref="([^"]+)"/)?.[1];
    if(!href)continue;
    if(opensNewTab(href)) {
      if(!tag.includes('target="_blank"')||!tag.includes('noopener')||!tag.includes('noreferrer'))errors.push('Missing safe new-tab attributes: '+href);
    } else if(tag.includes('target="_blank"'))errors.push('Unexpected new-tab link: '+href);
  }
  for(const [,ref] of content.matchAll(/\b(?:href|src)="([^"]+)"/g)){
   if(/^(?:https?:|mailto:|tel:|data:|\/\/)/i.test(ref))continue;
   const [url,anchor]=ref.split('#',2);
   let target=url?path.resolve(url.startsWith('/')?base:path.dirname(file),url.replace(/^\//,'')):file;
   try{
    if((await stat(target)).isDirectory())target=path.join(target,'index.html');
    await stat(target);
    if(anchor&&target.endsWith('.html')){
     const html=await readFile(target,'utf8');
     if(!html.includes('id="'+anchor+'"'))errors.push('Missing anchor '+ref+' in '+path.relative(root,file));
    }
   }catch{errors.push('Missing path '+ref+' in '+path.relative(root,file))}
  }
 }
}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}
console.log('PASS: '+count+' HTML files checked across production and offline builds');
