#!/usr/bin/env python3
"""
Add page numbers to List of Figures entries.

Strategy: extract section page numbers from the ToC SDT cached entries,
then for Figure X.Y match to section X.Y (or chapter X if section not found),
and add a right-aligned tab + page number to each LoF entry paragraph.
"""
import re
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

DOCX = 'thesis-output/Noversa_AI_Thesis.docx'

W_PPR   = qn('w:pPr')
W_BIDI  = qn('w:bidi')
W_JC    = qn('w:jc')
W_TABS  = qn('w:tabs')
W_TAB   = qn('w:tab')
W_R     = qn('w:r')
W_RPR   = qn('w:rPr')
W_T     = qn('w:t')
W_INSTR = qn('w:instrText')
XML_SPC = '{http://www.w3.org/XML/1998/namespace}space'

doc = Document(DOCX)
body = doc.element.body
paras = doc.paragraphs


# ══════════════════════════════════════════════════════════════════════════════
# STEP 1 — Build section → page map from ToC SDT cached entries
# ══════════════════════════════════════════════════════════════════════════════

section_pages = {}   # e.g. "6.8" → 60, "1" → 14, "3.2" → 31
toc_raw = []

for c in list(body):
    if c.tag.split('}')[-1] == 'sdt':
        instr = c.find('.//' + W_INSTR)
        if instr is not None and r'\o' in (instr.text or '') and 'TOC' in (instr.text or ''):
            for p_elem in c.findall('.//' + qn('w:p')):
                text = ''.join(t.text or '' for t in p_elem.findall('.//' + W_T)).strip()
                if not text:
                    continue
                toc_raw.append(text)
                # Match "X.Y ... NNN" or "X.Y.Z ... NNN" at end
                m = re.match(r'^(\d+(?:\.\d+)*)\s+.*?(\d+)$', text)
                if m:
                    section_pages[m.group(1)] = int(m.group(2))
                # Also chapter headings like "Chapter 3: Methodology30"
                m2 = re.match(r'^Chapter\s+(\d+)[:\s].*?(\d+)$', text)
                if m2:
                    section_pages[m2.group(1)] = int(m2.group(2))

print(f'ToC sections indexed: {len(section_pages)}')

# Quick spot-check
for k in ['1', '3.2', '6.8', '7.2', '15', '16.1', '16.3']:
    print(f'  Section {k} → p.{section_pages.get(k, "?")}')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 2 — Define 27 figures and their page numbers using section lookup
# ══════════════════════════════════════════════════════════════════════════════

# Manually curated mapping: figure prefix → section key to look up
# Figure X.Y → look up section X.Y first, then X (chapter)
FIGURE_SECTION_MAP = {
    'Figure 1.1':  ('1.5', '1'),   # Platform Overview section
    'Figure 3.2':  ('3.1', '3'),   # Agile methodology section
    'Figure 4.1':  ('4.6', '4'),   # Schedule feasibility / Gantt
    'Figure 5.1':  ('5.2', '5'),   # Stakeholder analysis
    'Figure 5.2':  ('5.1', '5'),   # Requirements engineering process
    'Figure 6.1':  ('6.1', '6'),   # Five-layer architecture
    'Figure 6.8':  ('6.8', '6'),   # Security architecture
    'Figure 7.1':  ('7.2', '7'),   # ERD
    'Figure 9.5':  ('9.2', '9'),   # Yjs CRDT collaboration
    'Figure 10.1': ('10.1', '10'), # Context diagram
    'Figure 10.2': ('10.2', '10'), # DFD level 0
    'Figure 10.3': ('10.3', '10'), # DFD level 1 PDF
    'Figure 10.4': ('10.4', '10'), # DFD level 1 CalmFlow
    'Figure 11.1': ('11.1', '11'), # Activity diagram registration
    'Figure 11.2': ('11.2', '11'), # Activity diagram AI chat
    'Figure 11.3': ('11.3', '11'), # Activity diagram LaTeX
    'Figure 12.1': ('12.1', '12'), # Use case Chat
    'Figure 12.2': ('12.2', '12'), # Use case LaTeX
    'Figure 12.3': ('12.3', '12'), # Use case CalmFlow
    'Figure 13.1': ('13.1', '13'), # Sequence diagram AI chat
    'Figure 13.2': ('13.2', '13'), # Sequence diagram LaTeX
    'Figure 13.3': ('13.3', '13'), # Sequence diagram CalmFlow
    'Figure 14.1': ('14.1', '14'), # Class diagram
    'Figure 15.1': ('15', '15'),   # V-model testing strategy
    'Figure 16.1': ('16.1', '16'), # Performance metrics
    'Figure 16.2': ('16.2', '16'), # Workflow comparison
    'Figure 16.3': ('16.3', '16'), # AI accuracy
}

def get_page(prefix):
    """Look up page for a figure prefix using the section map."""
    section_key, chapter_key = FIGURE_SECTION_MAP.get(prefix, (None, None))
    if section_key and section_key in section_pages:
        return section_pages[section_key]
    if chapter_key and chapter_key in section_pages:
        return section_pages[chapter_key]
    return None

# Verify all 27 figures resolve
print('\nFigure → page lookup:')
for prefix in FIGURE_SECTION_MAP:
    p = get_page(prefix)
    print(f'  {prefix:14s} → p.{p}')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 3 — Update each LoF entry paragraph to add tab + page number
# ══════════════════════════════════════════════════════════════════════════════

def ensure_tab_stop(pPr):
    """Add right-aligned dot-leader tab at position 9018 to pPr."""
    tabs = pPr.find(W_TABS)
    if tabs is None:
        tabs = OxmlElement('w:tabs')
        pPr.append(tabs)
    # Remove any existing tab at this position to avoid duplicates
    for t in list(tabs):
        if t.get(qn('w:pos')) == '9018':
            tabs.remove(t)
    tab = OxmlElement('w:tab')
    tab.set(qn('w:val'), 'right')
    tab.set(qn('w:pos'), '9018')
    tab.set(qn('w:leader'), 'dot')
    tabs.append(tab)


def add_page_run(p_elem, page_num, rPr_template=None):
    """Append a tab run + page-number run to a paragraph element."""
    # Tab run
    r_tab = OxmlElement('w:r')
    if rPr_template is not None:
        r_tab.append(rPr_template)
    w_tab = OxmlElement('w:tab')
    r_tab.append(w_tab)
    p_elem.append(r_tab)
    # Page number run
    r_pg = OxmlElement('w:r')
    rPr_pg = OxmlElement('w:rPr')
    sz = OxmlElement('w:sz'); sz.set(qn('w:val'), '20')
    szCs = OxmlElement('w:szCs'); szCs.set(qn('w:val'), '20')
    rPr_pg.append(sz); rPr_pg.append(szCs)
    r_pg.append(rPr_pg)
    t = OxmlElement('w:t')
    t.text = str(page_num)
    r_pg.append(t)
    p_elem.append(r_pg)


# Identify LoF entry paragraphs: those between LoF field para and end fldChar
lof_field_p = None
for c in list(body):
    if c.tag.split('}')[-1] == 'p':
        instr = c.find('.//' + W_INSTR)
        if instr is not None and 'Caption' in (instr.text or ''):
            lof_field_p = c
            break

updated = 0
skipped = 0

if lof_field_p is None:
    print('❌ LoF field paragraph not found!')
else:
    cursor = lof_field_p.getnext()
    while cursor is not None:
        tag = cursor.tag.split('}')[-1] if '}' in cursor.tag else cursor.tag
        if tag != 'p':
            break
        # Stop at end fldChar
        fc_elems = cursor.findall('.//' + qn('w:fldChar'))
        if any(fc.get(qn('w:fldCharType')) == 'end' for fc in fc_elems):
            break
        text = ''.join(t.text or '' for t in cursor.findall('.//' + W_T)).strip()
        if not text.startswith('Figure'):
            cursor = cursor.getnext()
            continue

        # Find which prefix matches this entry
        matched_prefix = None
        for prefix in FIGURE_SECTION_MAP:
            rest = text[len(prefix):]
            if text.startswith(prefix) and (not rest or not rest[0].isdigit()):
                matched_prefix = prefix
                break

        if matched_prefix is None:
            skipped += 1
            cursor = cursor.getnext()
            continue

        page_num = get_page(matched_prefix)
        if page_num is None:
            skipped += 1
            cursor = cursor.getnext()
            continue

        # Update pPr: add tab stop
        pPr = cursor.find(W_PPR)
        if pPr is None:
            pPr = OxmlElement('w:pPr')
            cursor.insert(0, pPr)
        ensure_tab_stop(pPr)

        # Remove any existing trailing tab/number runs (avoid duplicates on re-run)
        runs = cursor.findall(W_R)
        # Check if last run has a numeric-only text (page number already added)
        if runs:
            last_t = ''.join(t.text or '' for t in runs[-1].findall(W_T))
            if last_t.strip().isdigit():
                # Remove last two runs (tab run + page run)
                cursor.remove(runs[-1])
                runs2 = cursor.findall(W_R)
                if runs2:
                    last2_t = ''.join(t.text or '' for t in runs2[-1].findall(W_T))
                    if not last2_t.strip():  # tab run has no text
                        cursor.remove(runs2[-1])

        # Add tab + page number
        add_page_run(cursor, page_num)
        updated += 1
        cursor = cursor.getnext()

print(f'\n✅ Updated {updated} LoF entries with page numbers')
print(f'   Skipped: {skipped}')


# ══════════════════════════════════════════════════════════════════════════════
# SAVE
# ══════════════════════════════════════════════════════════════════════════════
doc.save(DOCX)
print(f'\n✅ Saved: {DOCX}')

# Spot-check: show first 5 LoF entries with their page numbers
doc2 = Document(DOCX)
paras2 = doc2.paragraphs
print('\nLoF preview (first 5):')
for i, p in enumerate(paras2):
    if p.text.strip() == 'List of Figures':
        for j in range(i+1, min(i+8, len(paras2))):
            t = paras2[j].text.strip()
            if t.startswith('Figure'):
                print(f'  "{t[:72]}"')
        break
