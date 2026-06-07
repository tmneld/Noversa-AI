#!/usr/bin/env python3
"""
Insert the 12 generated PNG figures into thesis DOCX.
For each figure: find its body caption paragraph, remove any
existing image paragraph immediately before it, then insert the
new PNG paragraph before the caption.
"""
import os
import copy
from docx import Document
from docx.shared import Inches
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

DOCX = 'thesis-output/Noversa_AI_Thesis.docx'
FIGS = 'thesis-output/figures'

FIGURE_MAP = [
    ('Figure 1.1',  'fig_1_1.png'),
    ('Figure 3.2',  'fig_3_2.png'),
    ('Figure 4.1',  'fig_4_1.png'),
    ('Figure 5.1',  'fig_5_1.png'),
    ('Figure 5.2',  'fig_5_2.png'),
    ('Figure 6.1',  'fig_6_1.png'),
    ('Figure 6.8',  'fig_6_8.png'),
    ('Figure 7.1',  'fig_7_1.png'),
    ('Figure 9.5',  'fig_9_5.png'),
    ('Figure 10.1', 'fig_10_1.png'),
    ('Figure 10.2', 'fig_10_2.png'),
    ('Figure 10.3', 'fig_10_3.png'),
    ('Figure 10.4', 'fig_10_4.png'),
    ('Figure 11.1', 'fig_11_1.png'),
    ('Figure 11.2', 'fig_11_2.png'),
    ('Figure 11.3', 'fig_11_3.png'),
    ('Figure 12.1', 'fig_12_1.png'),
    ('Figure 12.2', 'fig_12_2.png'),
    ('Figure 12.3', 'fig_12_3.png'),
    ('Figure 13.1', 'fig_13_1.png'),
    ('Figure 13.2', 'fig_13_2.png'),
    ('Figure 13.3', 'fig_13_3.png'),
    ('Figure 14.1', 'fig_14_1.png'),
    ('Figure 15.1', 'fig_15_1.png'),
    ('Figure 16.1', 'fig_16_1.png'),
    ('Figure 16.2', 'fig_16_2.png'),
    ('Figure 16.3', 'fig_16_3.png'),
]

W_P       = qn('w:p')
W_DRAWING = qn('w:drawing')
W_PPR     = qn('w:pPr')
W_JC      = qn('w:jc')
W_SPACING = qn('w:spacing')


def has_drawing(p_elem):
    return p_elem.find('.//' + W_DRAWING) is not None


def make_centered_pPr():
    """Return a pPr element that centers the paragraph."""
    pPr = OxmlElement('w:pPr')
    jc = OxmlElement('w:jc')
    jc.set(qn('w:val'), 'center')
    pPr.append(jc)
    sp = OxmlElement('w:spacing')
    sp.set(qn('w:before'), '60')   # ~3 pt before
    sp.set(qn('w:after'),  '60')   # ~3 pt after
    pPr.append(sp)
    return pPr


def insert_img_before(doc, target_p_elem, img_path, width_in=6.26):
    """
    Insert a new centred image paragraph immediately before target_p_elem.
    Uses a temporary paragraph at end-of-body to load the image part,
    then moves the XML node to the correct position.
    """
    # Build temp paragraph at end of body (so python-docx loads the image)
    tmp = doc.add_paragraph()
    tmp.add_run().add_picture(img_path, width=Inches(width_in))

    tmp_p = tmp._p

    # Remove any existing pPr from temp, replace with centred one
    existing_pPr = tmp_p.find(W_PPR)
    if existing_pPr is not None:
        tmp_p.remove(existing_pPr)
    tmp_p.insert(0, make_centered_pPr())

    # Deep-copy the fully-built element, then move to target position
    new_p = copy.deepcopy(tmp_p)
    target_p_elem.addprevious(new_p)

    # Remove the temporary paragraph from end of body
    tmp_p.getparent().remove(tmp_p)


def find_body_caption(doc, fig_prefix):
    """
    Find the LAST paragraph whose text starts with fig_prefix.
    The List-of-Figures entries appear early in the document;
    the actual body caption is the last occurrence.
    """
    found = None
    for para in doc.paragraphs:
        t = para.text.strip()
        if t.startswith(fig_prefix):
            found = para._p   # keep updating → last wins
    return found


doc = Document(DOCX)
print(f'Inserting figures into: {DOCX}\n')

ok = 0
for fig_prefix, fig_file in FIGURE_MAP:
    img_path = os.path.join(FIGS, fig_file)
    if not os.path.exists(img_path):
        print(f'  ✗ File missing: {img_path}')
        continue

    cap_p = find_body_caption(doc, fig_prefix)
    if cap_p is None:
        print(f'  ✗ Caption not found in document: "{fig_prefix}"')
        continue

    # Remove any existing image <w:p> elements immediately before caption
    removed = 0
    prev = cap_p.getprevious()
    while prev is not None and prev.tag == W_P:
        if has_drawing(prev):
            nxt_prev = prev.getprevious()
            prev.getparent().remove(prev)
            prev = nxt_prev
            removed += 1
        else:
            break   # stop at first non-image paragraph

    # Insert new image paragraph
    insert_img_before(doc, cap_p, img_path)
    note = f'  [{removed} old image(s) removed]' if removed else ''
    print(f'  ✓ {fig_prefix} → {fig_file}{note}')
    ok += 1

print(f'\nSaving … ({ok}/{len(FIGURE_MAP)} figures inserted)')
doc.save(DOCX)
print(f'✅ Saved: {DOCX}')
