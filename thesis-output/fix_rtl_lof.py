#!/usr/bin/env python3
"""
Task #53: Fix RTL text direction, pre-populate LoF, clean up jc=both on English paras.

Root cause (found):
  docDefaults pPr has <w:jc w:val="both"/> — Arabic-style justification as the
  document default. This makes every paragraph without an explicit jc setting render
  RTL, including the ToC SDT entries. English body paragraphs that copy this default
  explicitly also have jc=both.

Fixes:
  1. Change docDefaults pPr w:jc val="both" → "left" so the default is LTR.
  2. For English body paragraphs with explicit jc=both, change to "left" (or remove
     the override). Skip Arabic paragraphs (those containing Arabic Unicode chars).
  3. Replace the LoF placeholder with pre-populated figure entries (visible without F9).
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
W_RPR    = qn('w:rPr')
W_FLDCH  = qn('w:fldChar')
W_INSTR  = qn('w:instrText')
W_TAB    = qn('w:tab')
XML_SPC  = '{http://www.w3.org/XML/1998/namespace}space'

ARABIC_RE = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]')


def is_arabic(text):
    return bool(ARABIC_RE.search(text))


doc = Document(DOCX)
body = doc.element.body


# ══════════════════════════════════════════════════════════════════════════════
# STEP 1 — Fix docDefaults: change jc=both → jc=left
# ══════════════════════════════════════════════════════════════════════════════

styles_elem = doc.part.styles.element
doc_defaults = styles_elem.find(qn('w:docDefaults'))
fixed_defaults = False
if doc_defaults is not None:
    pPr_default = doc_defaults.find('.//' + W_PPR)
    if pPr_default is not None:
        jc = pPr_default.find(W_JC)
        if jc is not None and jc.get(qn('w:val')) == 'both':
            jc.set(qn('w:val'), 'left')
            fixed_defaults = True
            print('✅ docDefaults pPr: changed jc val="both" → "left"')
        elif jc is not None:
            print(f'   docDefaults jc already: {jc.get(qn("w:val"))}')
        else:
            print('   docDefaults has no jc element')

if not fixed_defaults:
    print('⚠️  docDefaults fix not applied (element not found or not both)')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 2 — Fix explicit jc=both on English paragraphs
#          Also add w:bidi val="0" for safety on English paragraphs
# ══════════════════════════════════════════════════════════════════════════════

# Fix ALL w:p elements throughout the body (including those inside SDTs)
all_p_elems = body.findall('.//' + qn('w:p'))

fixed_jc = 0
added_bidi = 0

for p_elem in all_p_elems:
    # Get all text content
    all_text = ''.join(t.text or '' for t in p_elem.findall('.//' + W_T))

    # Skip Arabic paragraphs
    if is_arabic(all_text):
        continue

    pPr = p_elem.find(W_PPR)

    # Fix jc=both → left on English paragraphs
    if pPr is not None:
        jc = pPr.find(W_JC)
        if jc is not None and jc.get(qn('w:val')) == 'both':
            jc.set(qn('w:val'), 'left')
            fixed_jc += 1

        # Add bidi=0 if not already present (forces LTR rendering)
        bidi = pPr.find(W_BIDI)
        if bidi is None:
            bidi_elem = OxmlElement('w:bidi')
            bidi_elem.set(qn('w:val'), '0')
            pPr.insert(0, bidi_elem)
            added_bidi += 1

print(f'✅ Fixed jc=both→left on {fixed_jc} English paragraphs')
print(f'✅ Added bidi=0 to {added_bidi} English paragraphs (LTR explicit)')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 3 — Pre-populate the LoF field with actual figure entries
# ══════════════════════════════════════════════════════════════════════════════

# Collect all Caption-style paragraphs from body
caption_entries = []
for p in doc.paragraphs:
    pPr = p._p.find(W_PPR)
    if pPr is None:
        continue
    pStyle = pPr.find(W_PSTYLE)
    if pStyle is None or pStyle.get(qn('w:val')) != 'Caption':
        continue
    t = p.text.strip()
    if t:
        caption_entries.append(t)

# Sort by figure number (e.g. Figure 1.1 before Figure 1.2 before Figure 2.1)
def fig_sort_key(text):
    m = re.match(r'Figure (\d+)\.(\d+)', text, re.IGNORECASE)
    if m:
        return (int(m.group(1)), int(m.group(2)))
    return (999, 999)

caption_entries.sort(key=fig_sort_key)
print(f'\n  Collected {len(caption_entries)} caption entries for LoF')
for entry in caption_entries[:3]:
    print(f'    "{entry[:65]}"')
print(f'    ...')

# Find the LoF field paragraph (has instrText with "Caption" in it)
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
    print(f'\n  Found LoF field paragraph. Replacing cached result...')

    # The field structure inside the paragraph:
    # [begin fldChar run] [instrText run] [separate fldChar run] [... cached result ...] [end fldChar run]
    # We need to:
    #   1. Find the "separate" fldChar run index
    #   2. Find the "end" fldChar run index
    #   3. Remove everything between them
    #   4. Insert new figure entry paragraphs as multi-paragraph field result

    # Since a Word TOC field should span multiple paragraphs, we'll convert this
    # single-paragraph field into a multi-paragraph structure:
    # Para 1: begin + instrText + separate
    # Para 2..N: figure entries
    # Para N+1: end

    # First, collect the begin, instr, and separate runs from the existing field para
    runs = list(lof_field_p)  # direct children of the <w:p>
    pPr_elem = lof_field_p.find(W_PPR)

    begin_runs = []    # runs up to and including separate fldChar
    end_runs = []      # runs from end fldChar onwards

    found_separate = False
    found_end = False

    for child in runs:
        tag = child.tag.split('}')[-1] if '}' in child.tag else child.tag
        if tag == 'pPr':
            continue
        if not found_separate:
            begin_runs.append(child)
            # Check if this run contains "separate" fldChar
            fc = child.find('.//' + W_FLDCH)
            if fc is not None and fc.get(qn('w:fldCharType')) == 'separate':
                found_separate = True
        elif not found_end:
            # Check if this run contains "end" fldChar
            fc = child.find('.//' + W_FLDCH)
            if fc is not None and fc.get(qn('w:fldCharType')) == 'end':
                found_end = True
                end_runs.append(child)
            # else: skip the old placeholder content

    # Build a rPr for LoF entries (small text, like ToC entries)
    def make_lof_entry_p(fig_text):
        """Create a paragraph for a LoF entry."""
        p = OxmlElement('w:p')
        pPr = OxmlElement('w:pPr')
        sp = OxmlElement('w:spacing')
        sp.set(qn('w:after'), '60')
        sp.set(qn('w:before'), '60')
        pPr.append(sp)
        # LTR direction
        bidi_e = OxmlElement('w:bidi')
        bidi_e.set(qn('w:val'), '0')
        pPr.append(bidi_e)
        p.append(pPr)
        r = OxmlElement('w:r')
        rPr = OxmlElement('w:rPr')
        sz = OxmlElement('w:sz')
        sz.set(qn('w:val'), '20')
        szCs = OxmlElement('w:szCs')
        szCs.set(qn('w:val'), '20')
        rPr.append(sz)
        rPr.append(szCs)
        r.append(rPr)
        t = OxmlElement('w:t')
        t.text = fig_text
        t.set(XML_SPC, 'preserve')
        r.append(t)
        p.append(r)
        return p

    def make_end_p():
        """Create a paragraph containing only the end fldChar."""
        p = OxmlElement('w:p')
        pPr = OxmlElement('w:pPr')
        bidi_e = OxmlElement('w:bidi')
        bidi_e.set(qn('w:val'), '0')
        pPr.append(bidi_e)
        p.append(pPr)
        r = OxmlElement('w:r')
        fc = OxmlElement('w:fldChar')
        fc.set(qn('w:fldCharType'), 'end')
        r.append(fc)
        p.append(r)
        return p

    # Build the replacement: first paragraph = begin + instr + separate (reuse existing)
    # Then rebuild the existing paragraph to contain only begin/instr/separate
    # Remove all children from the existing field para
    for child in list(lof_field_p):
        lof_field_p.remove(child)

    # Re-add: pPr (with LTR bidi), then begin/instr/separate runs
    new_pPr = OxmlElement('w:pPr')
    bidi_pPr = OxmlElement('w:bidi')
    bidi_pPr.set(qn('w:val'), '0')
    new_pPr.append(bidi_pPr)
    lof_field_p.append(new_pPr)

    for r in begin_runs:
        lof_field_p.append(copy.deepcopy(r))

    # Now insert the figure entry paragraphs and end paragraph AFTER the field para
    # (they become siblings in the body)
    anchor = lof_field_p
    insertion_order = []

    # End paragraph
    insertion_order.append(make_end_p())

    # Figure entries in REVERSE order (so they appear in correct order after insertions)
    for fig_text in reversed(caption_entries):
        insertion_order.append(make_lof_entry_p(fig_text))

    # Insert all after the field para (addnext would work, but we use addprevious on a sentinel)
    # Actually let's build a proper sequence by finding next sibling
    next_sibling = lof_field_p.getnext()

    for elem in reversed(insertion_order):
        if next_sibling is not None:
            next_sibling.addprevious(elem)
        else:
            body.append(elem)

    print(f'  ✅ LoF pre-populated with {len(caption_entries)} figure entries')
    print(f'  ✅ End fldChar placed after entries (multi-paragraph field structure)')


# ══════════════════════════════════════════════════════════════════════════════
# SAVE
# ══════════════════════════════════════════════════════════════════════════════
doc.save(DOCX)
print(f'\n✅ Saved: {DOCX}  ({len(doc.paragraphs)} paragraphs)')
