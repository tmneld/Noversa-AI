#!/usr/bin/env python3
"""
Task #53 correction: targeted RTL fix + 27-entry LoF pre-population.

Previous attempt changed docDefaults globally and set jc=left instead of removing.
This script corrects those issues:

1. Revert docDefaults jc from "left" back to "both" (the original value).
   Direction fix is done per-paragraph, not via docDefaults.

2. English body paragraphs after abstract (para > ABSTRACT_END):
   - REMOVE the jc element if it was set to "left" by the previous fix
   - Ensure w:bidi val="0" is present (already added by previous run, check here)
   Skip Arabic paragraphs (contain Arabic Unicode U+0600-U+06FF).

3. ToC SDT paragraphs: ensure w:bidi val="0" is present on each entry
   (required for correct LTR rendering — these paragraphs have no other fixes).

4. LoF: Replace the 80-entry cached result with exactly 27 entries
   matching the FIGURE_MAP set from insert_figures.py, in figure number order.
"""
import re
import copy
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

DOCX = 'thesis-output/Noversa_AI_Thesis.docx'

W_PPR    = qn('w:pPr')
W_PSTYLE = qn('w:pStyle')
W_JC     = qn('w:jc')
W_BIDI   = qn('w:bidi')
W_R      = qn('w:r')
W_T      = qn('w:t')
W_FLDCH  = qn('w:fldChar')
W_INSTR  = qn('w:instrText')
XML_SPC  = '{http://www.w3.org/XML/1998/namespace}space'

ARABIC_RE = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]')

# The 27 figures managed by insert_figures.py — in figure number order
FIGURE_MAP_PREFIXES = [
    'Figure 1.1', 'Figure 3.2', 'Figure 4.1', 'Figure 5.1', 'Figure 5.2',
    'Figure 6.1', 'Figure 6.8', 'Figure 7.1', 'Figure 9.5',
    'Figure 10.1', 'Figure 10.2', 'Figure 10.3', 'Figure 10.4',
    'Figure 11.1', 'Figure 11.2', 'Figure 11.3',
    'Figure 12.1', 'Figure 12.2', 'Figure 12.3',
    'Figure 13.1', 'Figure 13.2', 'Figure 13.3',
    'Figure 14.1', 'Figure 15.1',
    'Figure 16.1', 'Figure 16.2', 'Figure 16.3',
]

doc = Document(DOCX)
styles_elem = doc.part.styles.element
body = doc.element.body
paras = doc.paragraphs


# ══════════════════════════════════════════════════════════════════════════════
# STEP 1 — Revert docDefaults jc from "left" back to "both"
# ══════════════════════════════════════════════════════════════════════════════

doc_defaults = styles_elem.find(qn('w:docDefaults'))
if doc_defaults is not None:
    pPr_d = doc_defaults.find('.//' + W_PPR)
    if pPr_d is not None:
        jc_d = pPr_d.find(W_JC)
        if jc_d is not None and jc_d.get(qn('w:val')) == 'left':
            jc_d.set(qn('w:val'), 'both')
            print('✅ docDefaults: reverted jc "left" → "both" (original value)')
        else:
            print(f'   docDefaults jc is already: {jc_d.get(qn("w:val")) if jc_d is not None else "None"}')

print()


# ══════════════════════════════════════════════════════════════════════════════
# STEP 2 — Fix English body paragraphs (after abstract, not Arabic)
#          REMOVE jc=left override (let them inherit from docDefaults in LTR mode)
#          Ensure bidi=0 is present
# ══════════════════════════════════════════════════════════════════════════════

# Find abstract end: the last paragraph before "Table of Contents" heading
abstract_end_idx = 86  # safe default from diagnostic
for i, p in enumerate(paras):
    if p.text.strip() == 'Table of Contents':
        abstract_end_idx = i - 1
        break

removed_jc = 0
ensured_bidi = 0

for i, p in enumerate(paras):
    if i <= abstract_end_idx:
        continue

    all_text = p.text

    # Skip Arabic paragraphs
    if ARABIC_RE.search(all_text):
        continue

    pPr = p._p.find(W_PPR)
    if pPr is None:
        # Create a pPr for this paragraph
        pPr = OxmlElement('w:pPr')
        p._p.insert(0, pPr)

    # REMOVE the jc element if it's "left" (set by previous fix)
    jc = pPr.find(W_JC)
    if jc is not None and jc.get(qn('w:val')) == 'left':
        pPr.remove(jc)
        removed_jc += 1

    # Ensure bidi=0 is present (may already be there from previous fix)
    bidi = pPr.find(W_BIDI)
    if bidi is None:
        bidi_elem = OxmlElement('w:bidi')
        bidi_elem.set(qn('w:val'), '0')
        pPr.insert(0, bidi_elem)
        ensured_bidi += 1

print(f'✅ English body paragraphs (after abstract, non-Arabic):')
print(f'   Removed jc="left" override: {removed_jc}')
print(f'   Added bidi=0 (new): {ensured_bidi}')
print()


# ══════════════════════════════════════════════════════════════════════════════
# STEP 3 — ToC SDT paragraphs: ensure bidi=0 on each entry
# ══════════════════════════════════════════════════════════════════════════════

toc_bidi_fixed = 0
for c in list(body):
    if c.tag.split('}')[-1] == 'sdt':
        instr = c.find('.//' + W_INSTR)
        if instr is not None and r'\o' in (instr.text or '') and 'TOC' in (instr.text or ''):
            sdt_paras = c.findall('.//' + qn('w:p'))
            for p_elem in sdt_paras:
                pPr = p_elem.find(W_PPR)
                if pPr is None:
                    pPr = OxmlElement('w:pPr')
                    p_elem.insert(0, pPr)
                bidi = pPr.find(W_BIDI)
                if bidi is None:
                    bidi_elem = OxmlElement('w:bidi')
                    bidi_elem.set(qn('w:val'), '0')
                    pPr.insert(0, bidi_elem)
                    toc_bidi_fixed += 1
                elif bidi.get(qn('w:val')) != '0':
                    bidi.set(qn('w:val'), '0')
                    toc_bidi_fixed += 1
            break

print(f'✅ ToC SDT: ensured bidi=0 on {toc_bidi_fixed} entries')
print()


# ══════════════════════════════════════════════════════════════════════════════
# STEP 4 — Fix LoF: replace 80-entry cached result with 27 FIGURE_MAP entries
# ══════════════════════════════════════════════════════════════════════════════

# Collect the 27 caption texts (last occurrence in body = body caption, not LoF entry)
# Use exact-boundary match: prefix must not be followed by a digit
# e.g. 'Figure 16.1' must NOT match 'Figure 16.10' or 'Figure 16.11'
def matches_fig_prefix(text, prefix):
    if not text.startswith(prefix):
        return False
    rest = text[len(prefix):]
    # Must be end-of-string or non-digit next char (colon, space, em-dash, etc.)
    return not rest or not rest[0].isdigit()

fig_captions = {}
for p in paras:
    t = p.text.strip()
    for prefix in FIGURE_MAP_PREFIXES:
        if matches_fig_prefix(t, prefix):
            fig_captions[prefix] = t  # last occurrence wins

print(f'  Collected {len(fig_captions)}/27 figure captions')
missing = [p for p in FIGURE_MAP_PREFIXES if p not in fig_captions]
if missing:
    print(f'  ⚠️  Missing: {missing}')

# The 27 entries in FIGURE_MAP order
lof_entries = [fig_captions[p] for p in FIGURE_MAP_PREFIXES if p in fig_captions]


def make_lof_entry_p(text):
    """Create a plain LoF entry paragraph with LTR direction and 10pt font."""
    p = OxmlElement('w:p')
    pPr = OxmlElement('w:pPr')
    # LTR explicit
    bidi_e = OxmlElement('w:bidi')
    bidi_e.set(qn('w:val'), '0')
    pPr.append(bidi_e)
    # Spacing
    sp = OxmlElement('w:spacing')
    sp.set(qn('w:after'), '60')
    sp.set(qn('w:before'), '60')
    pPr.append(sp)
    # Right-aligned tab with dot leader (matches ToC style)
    tabs = OxmlElement('w:tabs')
    tab = OxmlElement('w:tab')
    tab.set(qn('w:val'), 'right')
    tab.set(qn('w:pos'), '9018')
    tab.set(qn('w:leader'), 'dot')
    tabs.append(tab)
    pPr.append(tabs)
    p.append(pPr)
    # Run with text
    r = OxmlElement('w:r')
    rPr = OxmlElement('w:rPr')
    sz = OxmlElement('w:sz'); sz.set(qn('w:val'), '20')
    szCs = OxmlElement('w:szCs'); szCs.set(qn('w:val'), '20')
    rPr.append(sz); rPr.append(szCs)
    r.append(rPr)
    t_elem = OxmlElement('w:t')
    t_elem.text = text
    t_elem.set(XML_SPC, 'preserve')
    r.append(t_elem)
    p.append(r)
    return p


def make_end_p():
    """Paragraph containing only the end fldChar."""
    p = OxmlElement('w:p')
    pPr = OxmlElement('w:pPr')
    bidi_e = OxmlElement('w:bidi'); bidi_e.set(qn('w:val'), '0')
    pPr.append(bidi_e)
    p.append(pPr)
    r = OxmlElement('w:r')
    fc = OxmlElement('w:fldChar')
    fc.set(qn('w:fldCharType'), 'end')
    r.append(fc)
    p.append(r)
    return p


# Find the LoF field paragraph (begin + instrText with Caption)
lof_field_p = None
for c in list(body):
    if c.tag.split('}')[-1] == 'p':
        instr = c.find('.//' + W_INSTR)
        if instr is not None and 'Caption' in (instr.text or ''):
            lof_field_p = c
            break

if lof_field_p is None:
    print('❌ LoF field paragraph not found!')
else:
    # Find where the current end fldChar is (may be in a sibling paragraph from prev fix)
    # Find and remove all existing LoF cached entry paragraphs and end paragraph
    # between lof_field_p and "List of Tables" heading

    # Collect siblings to remove: everything after lof_field_p up to "List of Tables" para
    to_remove = []
    cursor = lof_field_p.getnext()
    while cursor is not None:
        tag = cursor.tag.split('}')[-1] if '}' in cursor.tag else cursor.tag
        if tag != 'p':
            break
        text = ''.join(t.text or '' for t in cursor.findall('.//' + W_T))
        if text.strip() == 'List of Tables':
            break
        to_remove.append(cursor)
        cursor = cursor.getnext()

    # Remove old cached entries and end para
    for elem in to_remove:
        elem.getparent().remove(elem)

    print(f'  Removed {len(to_remove)} old LoF cached entries')

    # Also ensure the lof_field_p itself has begin+instr+separate but NOT the old end
    # Remove any end fldChar from lof_field_p if it still has one
    for r_elem in list(lof_field_p):
        fc = r_elem.find('.//' + W_FLDCH)
        if fc is not None and fc.get(qn('w:fldCharType')) == 'end':
            lof_field_p.remove(r_elem)

    # Add bidi=0 to the lof_field_p pPr
    pPr_lof = lof_field_p.find(W_PPR)
    if pPr_lof is None:
        pPr_lof = OxmlElement('w:pPr')
        lof_field_p.insert(0, pPr_lof)
    bidi_lof = pPr_lof.find(W_BIDI)
    if bidi_lof is None:
        bidi_lof = OxmlElement('w:bidi')
        bidi_lof.set(qn('w:val'), '0')
        pPr_lof.insert(0, bidi_lof)

    # Insert new entries + end paragraph AFTER lof_field_p
    # Strategy: find the List-of-Tables paragraph as the fixed boundary,
    # then:
    #   1. Insert end_para before List-of-Tables
    #   2. Insert each entry in FORWARD order before end_para
    # This produces: lof_field_p | Figure 1.1 | ... | Figure 16.3 | end_para | LoT
    list_of_tables_p = None
    for c in list(body):
        if c.tag.split('}')[-1] == 'p':
            text = ''.join(t.text or '' for t in c.findall('.//' + W_T))
            if text.strip() == 'List of Tables':
                list_of_tables_p = c
                break

    if list_of_tables_p is not None:
        lot_anchor = list_of_tables_p
    else:
        lot_anchor = lof_field_p.getnext()

    # Step A: insert end_para immediately before List-of-Tables
    end_para = make_end_p()
    if lot_anchor is not None:
        lot_anchor.addprevious(end_para)
    else:
        body.append(end_para)

    # Step B: insert each entry in FORWARD order before end_para
    # After each insertion end_para stays in place; new item goes right before it
    for entry_text in lof_entries:
        elem = make_lof_entry_p(entry_text)
        end_para.addprevious(elem)

    print(f'  ✅ Inserted {len(lof_entries)} LoF entries (+ end fldChar)')

print()


# ══════════════════════════════════════════════════════════════════════════════
# SAVE & VERIFY
# ══════════════════════════════════════════════════════════════════════════════
doc.save(DOCX)
print(f'✅ Saved: {DOCX}  ({len(doc.paragraphs)} paragraphs)')

# Quick verification
doc2 = Document(DOCX)
paras2 = doc2.paragraphs

# Check docDefaults
styles2 = doc2.part.styles.element
dd = styles2.find(qn('w:docDefaults'))
pPr_dd = dd.find('.//' + W_PPR) if dd is not None else None
jc_dd = pPr_dd.find(W_JC) if pPr_dd is not None else None
print(f'\n  docDefaults jc: {jc_dd.get(qn("w:val")) if jc_dd is not None else "None"}  (should be "both")')

# Check "Three distinct" paragraph
for p in paras2:
    if 'Three distinct' in p.text:
        pPr = p._p.find(W_PPR)
        jc = pPr.find(W_JC) if pPr is not None else None
        bidi = pPr.find(W_BIDI) if pPr is not None else None
        print(f'  §1.2 para: jc={jc.get(qn("w:val")) if jc is not None else "None (removed)"}  bidi={bidi.get(qn("w:val")) if bidi is not None else "None"}')
        break

# Check LoF entries count
for i, p in enumerate(paras2):
    if p.text.strip() == 'List of Figures':
        count = 0
        for j in range(i+1, min(i+40, len(paras2))):
            t = paras2[j].text.strip()
            if t.startswith('Figure'):
                count += 1
            elif t == 'List of Tables':
                break
        print(f'  LoF visible entries: {count}  (should be 27)')
        break
