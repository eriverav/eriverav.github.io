// Create a Mac-friendly offline review copy with relative links.
// Generated HTML/CSS is kept separate from editable content and shared assets.
import {readdir, mkdir, readFile, writeFile, cp, rm, stat} from 'node:fs/promises';
import path from 'node:path';
const base=process.cwd(), dist=path.join(base,'dist'), preview=path.join(base,'preview');
await rm(preview,{recursive:true,force:true}); await mkdir(preview,{recursive:true});
async function walk(dir){let files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())files.push(...await walk(p));else files.push(p)}return files}
const files=await walk(dist);
for(const f of files){
  const rel=path.relative(dist,f);
  if(rel.startsWith('_astro'+path.sep)){const dest=path.join(preview,rel);await mkdir(path.dirname(dest),{recursive:true});await cp(f,dest)}
  if(!rel.endsWith('.html'))continue;
  const dest=path.join(preview,rel);
  await mkdir(path.dirname(dest),{recursive:true});
  function rewrite(href){
    const [pathname,fragment='']=href.split('#',2);
    if(pathname.startsWith('//'))return href;
    let target;
    if(/^\/(images|documents)\/[^/]/.test(pathname))target=path.join(base,'public',pathname);
    else if(pathname.startsWith('/_astro/'))target=path.join(preview,pathname);
    else target=path.join(preview,pathname,'index.html');
    return path.relative(path.dirname(dest),target).split(path.sep).join('/')+(fragment?'#'+fragment:'');
  }
  let html=await readFile(f,'utf8');
  html=html.replace(/\b(href|src)="(\/(?!\/)[^"]*)"/g,(_,attr,url)=>attr+'="'+rewrite(url)+'"');
  html=html.replace(/(content="0; url=)(\/[^"]*)"/g,(_,a,b)=>a+rewrite(b)+'"');
  await writeFile(dest,html);
}
console.log('Offline preview: preview/index.html');
