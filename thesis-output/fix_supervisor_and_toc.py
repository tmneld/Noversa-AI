#!/usr/bin/env python3
"""
Task #50: Move & rewrite Supervisor Appreciation + make ToC/LoF automatic.

Steps:
1. Remove Supervisor Appreciation block from its current location
   (after Acknowledgment) and re-insert it (with new text) immediately
   before the Approval and Signature Page heading.
2. Apply Caption paragraph style to all figure captions in the document body
   so Word's TOC field can collect them automatically.
3. Replace the manual ToC entry paragraphs with a proper Word TOC field
   (dirty=true → Word refreshes on open).
4. Replace the manual LoF entry paragraphs with a Word TOC field for figures.
"""
import re
import copy
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

DOCX = 'thesis-output/Noversa_AI_Thesis.docx'

W_PPR    = qn('w:pPr')
W_PSTYLE = qn('w:pStyle')
W_PBB    = qn('w:pageBreakBefore')
W_R      = qn('w:r')
W_RPR    = qn('w:rPr')
W_T      = qn('w:t')
W_FLDCH  = qn('w:fldChar')
W_INSTR  = qn('w:instrText')
XML_SPC  = '{http://www.w3.org/XML/1998/namespace}space'

# ── New Supervisor Appreciation body text ─────────────────────────────────────
NEW_BODY_PARAS = [
    (
        "It is with the deepest sense of honour and gratitude that I dedicate this page "
        "to my supervisor, Dr. Ayatallah Gamal Abbas, Faculty of Computers and Artificial "
        "Intelligence, Damietta University \u2014 whose guidance has been the compass that "
        "directed this entire work."
    ),
    (
        "From the earliest stages of conceptualisation to the final lines of this thesis, "
        "Dr. Ayatallah\u2019s scholarly insight, meticulous attention to detail, and patient "
        "mentorship were present at every turning point. Her ability to see both the "
        "broader vision and the finest nuance shaped not only the quality of this research, "
        "but the way I approach academic work altogether."
    ),
    (
        "What sets Dr. Ayatallah apart is not only her academic excellence, but the rare "
        "warmth and encouragement she offered at moments when the path was uncertain. "
        "Her words \u2014 always precise, always purposeful \u2014 carried the kind of confidence "
        "in this project that a researcher needs more than any reference or resource."
    ),
    (
        "This thesis is, in no small measure, a reflection of her dedication to her "
        "students and to the pursuit of knowledge. I am profoundly grateful for the time, "
        "care, and intellectual generosity she invested in this work, and I carry forward "
        "her example as the highest standard I aspire to meet."
    ),
]


# ── XML helpers ───────────────────────────────────────────────────────────────

def make_run(text, rpr_template=None):
    r = OxmlElement('w:r')
    if rpr_template is not None:
        r.append(copy.deepcopy(rpr_template))
    t = OxmlElement('w:t')
    t.text = text
    t.set(XML_SPC, 'preserve')
    r.append(t)
    return r


def make_heading1_p(text, heading_template_p):
    """Clone a Heading 1 paragraph XML, replacing the text content."""
    new_p = OxmlElement('w:p')
    src_pPr = heading_template_p._p.find(W_PPR)
    if src_pPr is not None:
        new_p.append(copy.deepcopy(src_pPr))
    first_r = heading_template_p._p.find(W_R)
    rpr = first_r.find(W_RPR) if first_r is not None else None
    new_p.append(make_run(text, rpr))
    return new_p


def make_body_p(text, body_template_p):
    """Clone a body paragraph XML, replacing text."""
    new_p = OxmlElement('w:p')
    src_pPr = body_template_p._p.find(W_PPR)
    if src_pPr is not None:
        new_p.append(copy.deepcopy(src_pPr))
    first_r = body_template_p._p.find(W_R)
    rpr = first_r.find(W_RPR) if first_r is not None else None
    new_p.append(make_run(text, rpr))
    return new_p


def make_empty_p(body_template_p):
    return make_body_p('', body_template_p)


def make_toc_field_p(instr_text, placeholder='[ Update this field in Microsoft Word: right-click \u2192 Update Field ]'):
    """
    Build a single paragraph containing a complete Word TOC field.
    begin fldChar → instrText → separate fldChar → placeholder run → end fldChar
    The w:dirty="true" flag tells Word to regenerate the field on open.
    """
    p = OxmlElement('w:p')

    def fld_run(fld_type, dirty=False):
        r = OxmlElement('w:r')
        fc = OxmlElement('w:fldChar')
        fc.set(qn('w:fldCharType'), fld_type)
        if dirty:
            fc.set(qn('w:dirty'), 'true')
        r.append(fc)
        return r

    def instr_run(text):
        r = OxmlElement('w:r')
        it = OxmlElement('w:instrText')
        it.set(XML_SPC, 'preserve')
        it.text = text
        r.append(it)
        return r

    p.append(fld_run('begin', dirty=True))
    p.append(instr_run(f' {instr_text} '))
    p.append(fld_run('separate'))
    p.append(make_run(placeholder))
    p.append(fld_run('end'))
    return p


# ── Open document ─────────────────────────────────────────────────────────────
doc = Document(DOCX)
print(f'Opened {DOCX}  ({len(doc.paragraphs)} paragraphs)')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 1 — Move Supervisor Appreciation
# ══════════════════════════════════════════════════════════════════════════════

paras = doc.paragraphs

# Find key landmark paragraphs
approval_heading_p = None    # "Approval and Signature Page" — insert BEFORE this
supervisor_heading_p = None  # current "Supervisor Appreciation" heading
ack_body_template = None     # a normal body paragraph to copy style from

for i, p in enumerate(paras):
    t = p.text.strip()
    if t == 'Approval and Signature Page' and approval_heading_p is None:
        approval_heading_p = p
    if t == 'Supervisor Appreciation' and supervisor_heading_p is None:
        supervisor_heading_p = p
    if t == 'Acknowledgment' and ack_body_template is None:
        # next non-empty para is a body paragraph
        for j in range(i+1, min(i+5, len(paras))):
            if paras[j].text.strip():
                ack_body_template = paras[j]
                break

assert approval_heading_p is not None, 'Could not find Approval and Signature Page'
assert supervisor_heading_p is not None, 'Could not find Supervisor Appreciation heading'
print(f'  Approval heading found, Supervisor Appreciation heading found')

# Remove the existing Supervisor Appreciation block
# (heading + empty lines + body paragraphs, until we hit الملخص العربي)
sup_start = None
for i, p in enumerate(paras):
    if p._p is supervisor_heading_p._p:
        sup_start = i
        break

to_remove = []
i = sup_start
while i < len(paras):
    t = paras[i].text.strip()
    if i > sup_start and t == 'الملخص العربي':
        break
    to_remove.append(paras[i]._p)
    i += 1

for elem in to_remove:
    elem.getparent().remove(elem)
print(f'  Removed {len(to_remove)} Supervisor Appreciation paragraphs from old location')

# Rebuild after removals
paras = doc.paragraphs

# Re-find Approval heading (same XML element, still valid)
# Build the new Supervisor Appreciation block and insert before Approval heading
heading_template = None
for p in paras:
    if p.style and p.style.name == 'Heading 1' and p.text.strip():
        heading_template = p
        break

# Insert elements in REVERSE order before the Approval heading anchor
# (because each addprevious shifts relative to anchor)
anchor = approval_heading_p._p

elements_to_insert = []
elements_to_insert.append(make_heading1_p('Supervisor Appreciation', heading_template))
elements_to_insert.append(make_empty_p(ack_body_template))
for body_text in NEW_BODY_PARAS:
    elements_to_insert.append(make_body_p(body_text, ack_body_template))
    elements_to_insert.append(make_empty_p(ack_body_template))

# Insert in order: each addprevious(anchor) inserts just before anchor,
# so we go in reverse to maintain correct order
for elem in reversed(elements_to_insert):
    anchor.addprevious(elem)

print(f'  Inserted new Supervisor Appreciation page before Approval and Signature Page')

# Verify placement
paras = doc.paragraphs
for i, p in enumerate(paras):
    if p.text.strip() == 'Supervisor Appreciation':
        prev_t = paras[i-1].text.strip() if i > 0 else ''
        next_t = paras[i+1].text.strip() if i+1 < len(paras) else ''
        print(f'  ✅ Supervisor Appreciation at para {i}')
        print(f'     Before: "{prev_t[:50]}"')
        print(f'     After:  "{next_t[:50]}"')
        # Check next heading is Approval
        for j in range(i+1, min(i+15, len(paras))):
            if paras[j].text.strip() == 'Approval and Signature Page':
                print(f'  ✅ Approval and Signature Page follows at para {j}')
                break
        break


# ══════════════════════════════════════════════════════════════════════════════
# STEP 2 — Apply Caption style to figure captions in the body
# ══════════════════════════════════════════════════════════════════════════════

paras = doc.paragraphs
CAPTION_PATTERN = re.compile(r'^Figure \d+\.\d+[a-z]?:', re.IGNORECASE)
caption_count = 0

# Find first paragraph past the LoF section boundary
# LoF ends at "List of Tables" or first Heading 1 after LoF
lof_end_para = 200  # safe default — all captions are well past this

for i, p in enumerate(paras):
    if i < lof_end_para:
        continue
    t = p.text.strip()
    if CAPTION_PATTERN.match(t):
        # Set paragraph style to Caption
        pPr = p._p.find(W_PPR)
        if pPr is None:
            pPr = OxmlElement('w:pPr')
            p._p.insert(0, pPr)
        pStyle = pPr.find(W_PSTYLE)
        if pStyle is None:
            pStyle = OxmlElement('w:pStyle')
            pPr.insert(0, pStyle)
        pStyle.set(qn('w:val'), 'Caption')
        caption_count += 1

print(f'\n  ✅ Applied Caption style to {caption_count} figure caption paragraphs')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 3 — Replace manual ToC entries with a Word TOC field
# ══════════════════════════════════════════════════════════════════════════════

paras = doc.paragraphs

# Find Table of Contents heading and LoF heading
toc_heading_idx = None
lof_heading_idx = None

for i, p in enumerate(paras):
    t = p.text.strip()
    if t == 'Table of Contents' and toc_heading_idx is None:
        toc_heading_idx = i
    # LoF heading comes after ToC — it's a Heading 1 and starts "List of Figures"
    if toc_heading_idx and i > toc_heading_idx and t == 'List of Figures':
        lof_heading_idx = i
        break

print(f'\n  ToC heading at para {toc_heading_idx}')
print(f'  LoF heading at para {lof_heading_idx}')

# All paragraphs BETWEEN toc_heading_idx+1 and lof_heading_idx-1 are manual ToC entries
toc_entries = list(range(toc_heading_idx + 1, lof_heading_idx))
print(f'  Removing {len(toc_entries)} manual ToC entry paragraphs')

# Collect XML elements to remove
toc_entry_elems = [paras[i]._p for i in toc_entries]
for elem in toc_entry_elems:
    elem.getparent().remove(elem)

# Rebuild
paras = doc.paragraphs

# Re-find LoF heading (now shifted)
lof_heading_idx_new = None
for i, p in enumerate(paras):
    if p.text.strip() == 'List of Figures':
        lof_heading_idx_new = i
        break

# Insert TOC field paragraph before LoF heading
toc_field_p = make_toc_field_p(
    r'TOC \o "1-3" \h \z \u',
    placeholder='[ Open in Microsoft Word and press Ctrl+A then F9 to update all fields ]'
)
paras[lof_heading_idx_new]._p.addprevious(toc_field_p)
# Add empty paragraph after field
empty_after = make_empty_p(ack_body_template)
paras[lof_heading_idx_new]._p.addprevious(empty_after)

print(f'  ✅ Inserted TOC field before List of Figures')


# ══════════════════════════════════════════════════════════════════════════════
# STEP 4 — Replace manual LoF entries with a Word TOC field for figures
# ══════════════════════════════════════════════════════════════════════════════

paras = doc.paragraphs

# Find LoF heading and end of LoF (List of Tables or next major section)
lof_h_idx = None
lof_end_idx = None

for i, p in enumerate(paras):
    t = p.text.strip()
    if t == 'List of Figures' and lof_h_idx is None:
        lof_h_idx = i
    if lof_h_idx and i > lof_h_idx:
        # End = "List of Tables" heading OR first chapter heading
        if t == 'List of Tables' or (t.startswith('Chapter 1') and i > lof_h_idx + 5):
            lof_end_idx = i
            break

print(f'\n  LoF heading at para {lof_h_idx}')
print(f'  LoF ends at para {lof_end_idx} ("{paras[lof_end_idx].text.strip()[:40]}")')

lof_entry_range = list(range(lof_h_idx + 1, lof_end_idx))
print(f'  Removing {len(lof_entry_range)} manual LoF entry paragraphs')

lof_entry_elems = [paras[i]._p for i in lof_entry_range]
for elem in lof_entry_elems:
    elem.getparent().remove(elem)

# Rebuild
paras = doc.paragraphs

# Re-find LoF end heading
lof_end_p = None
for p in paras:
    t = p.text.strip()
    if t == 'List of Tables' or t.startswith('Chapter 1:'):
        lof_end_p = p
        break

# Insert LoF TOC field before the end heading
lof_field_p = make_toc_field_p(
    r'TOC \h \z \t "Caption,1"',
    placeholder='[ Open in Microsoft Word and press Ctrl+A then F9 to update all fields ]'
)
lof_end_p._p.addprevious(lof_field_p)
empty_after2 = make_empty_p(ack_body_template)
lof_end_p._p.addprevious(empty_after2)

print(f'  ✅ Inserted LoF TOC field (collects Caption-style paragraphs)')


# ══════════════════════════════════════════════════════════════════════════════
# SAVE
# ══════════════════════════════════════════════════════════════════════════════
doc.save(DOCX)
print(f'\n✅ Saved: {DOCX}')
print(f'   Total paragraphs now: {len(doc.paragraphs)}')
