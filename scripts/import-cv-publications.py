#!/usr/bin/env python3
"""Convert the publication section of Ed's LaTeX CV into a website BibTeX.
Inputs: CV ZIP (sections/publications.tex). Outputs: publications.bib.
Created: 2026-12-29. Dependencies: Python standard library only.
The CV abbreviates some author lists; this script never reconstructs them."""
from pathlib import Path
from zipfile import ZipFile
import re, sys, unicodedata

def latex_text(s):
    s = s.replace(r'$^\textbf{\small{*}}$', '*')
    s = re.sub(r"\\(['.])\{([A-Za-z])\}", lambda m: unicodedata.normalize("NFC", m[2]+{"'":"\u0301",".":"\u0307"}[m[1]]), s)
    s = re.sub(r'\\(?:textbf|emph)\{([^{}]*)\}',r'\1',s)
    s = re.sub(r'\$_\{(\d+)\}\$', lambda m: m[1].translate(str.maketrans("0123456789","₀₁₂₃₄₅₆₇₈₉")),s)
    s = s.replace(r'$\sim2$', '∼2').replace(r'\&','&').replace(r'\\',' ')
    if '\\' in s or '$' in s: raise ValueError(f"Unconverted LaTeX: {s}")
    return ' '.join(s.split())

# Split the author/title boundary using the author-initial syntax used in this CV.
# Two punctuation anomalies in the CV are normalized only for splitting.
name_pattern = r"[^,]+?,\s*(?:[A-Z]\.\s*)+(?:-[A-Z]\.\s*)*\*?"
author_pattern = re.compile(name_pattern)
def split_authors(s):
    s = s.replace('Bramson, A., M.,','Bramson, A. M.,').replace('Micheluz, A. Pinzari, F.,','Micheluz, A., Pinzari, F.,')
    # Explicitly preserve CV's abbreviated author wording.
    if re.search(r'et al\.? including',s):
        m = re.match(r"(.+?et al\.? including Rivera-Valentín, E\. G\.),\s*(.+)$",s)
        if not m: raise ValueError(s)
        display = m[1]
        first=re.split(r',?\s+et al\.? including',display)[0].rstrip(',')
        return display, first.replace('*','')+' and others',m[2],True
    authors=[]; remain=s
    while True:
        remain=remain.removeprefix('and ').lstrip()
        if remain.startswith('et al.,'):
            authors.append('et al.');remain=remain[len('et al.,'):].strip();break
        m=author_pattern.match(remain)
        if not m:break
        # A genuine author must be followed by a comma separating it from the next author/title.
        tail=remain[m.end():].lstrip()
        if not tail.startswith(','):break
        authors.append(m[0].strip());remain=tail[1:].strip()
        # Titles can contain commas and initials; after at least two authors check first token.
        if not re.match(r"(?:and )?(?:[\w'’.-]+(?: [\w'’.-]+){0,3}),\s*[A-Z]\.|et al\.,",remain):
            break
    if not authors or not remain:raise ValueError(s)
    abbreviated='et al.' in authors
    bibauthors=' and '.join('others' if a=='et al.' else a.replace('*','') for a in authors)
    return ', '.join(authors),bibauthors,remain,abbreviated

def main():
    src=Path(sys.argv[1]); out=Path(sys.argv[2])
    with ZipFile(src) as z: text=z.read('sections/publications.tex').decode()
    lines=[l.strip().split('%',1)[0].strip() for l in text.splitlines() if l.strip().startswith(r'\item')]
    entries=[]; keys=set()
    for i,line in enumerate(lines,1):
        m=re.match(r'\\item\s+\\textcolor\{indigo\}\{(\d{4})\}\.\s*(.*)',line)
        if not m:raise ValueError(line)
        year,rest=m.groups()
        # Last emphasized phrase is the venue (earlier emphasis may be in title).
        venues=list(re.finditer(r'\\emph\{([^{}]+)\}',rest))
        v=venues[-1]
        journal=latex_text(v[1]); left=latex_text(rest[:v.start()]).rstrip(' .')
        # Preserve terminal punctuation within the title (e.g., question marks).
        display,authors,title,abbreviated=split_authors(left)
        doi=re.search(r'\\doi\{([^}]+)\}',rest)
        isbn=re.search(r'ISBN:\s*\\href\{([^}]+)\}\{([^}]+)\}',rest)
        first=authors.split(',')[0].lower()
        first=unicodedata.normalize('NFKD',first).encode('ascii','ignore').decode()
        key=re.sub(r'[^a-z0-9]','',first)+year+str(i).zfill(2)
        assert key not in keys;keys.add(key)
        fields={'author':authors,'author_display':display,'title':title,'year':year}
        fields['booktitle' if isbn else 'journal']=journal.removeprefix('Book: ')
        if doi:fields['doi']=doi[1]
        elif isbn:fields['isbn']=isbn[2];fields['url']=isbn[1]
        else:raise ValueError('No DOI or ISBN: '+line)
        if abbreviated:fields['note']='Author list abbreviated in source CV; verify full author list before citation use.'
        assert 'Rivera-Valentín' in display,(i,display,title)
        assert len(title)>10,(i,display,title)
        print(f'{i:02} {year} | {display} | {title}')
        entries.append('@'+('incollection' if isbn else 'article')+'{'+key+',\n'+''.join('  '+k+' = {'+v+'},\n' for k,v in fields.items())+'}\n')
    assert len(entries)==len(lines)
    out.write_text('% Generated from sections/publications.tex, 2026-12-29.\n% author_display preserves the CV citation author wording and advisee asterisks.\n% Entries with abbreviated author lists are provisional for scholarly citation.\n\n'+'\n'.join(entries))
    print(f'Wrote {len(entries)} entries to {out}')
if __name__=='__main__':main()
