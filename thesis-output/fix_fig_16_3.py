#!/usr/bin/env python3
"""
Fix Figure 16.3 placement in the thesis DOCX.

Problems found:
1. fig_16_3.png was inserted before the LoF entry "Figure 16.3 AI Intent Detection…"
   (para ~153) because there was no body caption → image ended up INSIDE the LoF.
2. Figure 16.3 body caption is missing from Chapter 16 body text.

Fix:
1. Remove the misplaced image paragraph from the LoF section.
2. Insert a "Figure 16.3: AI Intent Detection Accuracy by Tool Category" caption
   paragraph immediately before the "16.4 Research Question Evidence" heading
   in the document body.
3. Save the DOCX.
   After this, run insert_figures.py normally — it will find the new body caption
   and insert fig_16_3.png in the correct location.
"""
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy

DOCX = 'thesis-output/Noversa_AI_Thesis.docx'

W_P       = qn('w:p')
W_DRAWING = qn('w:drawing')
W_PPR     = qn('w:pPr')


def has_drawing(p_elem):
    return p_elem.find('.//' + W_DRAWING) is not None


doc = Document(DOCX)
paras = doc.paragraphs
print(f'Opened: {DOCX}  ({len(paras)} paragraphs)')

# ── Step 1: Find and remove the misplaced image in the LoF section ────────────
# The LoF entries appear early in the document (paras < 200).
# Look for an image paragraph that sits between "Figure 16.2 …" and
# "Figure 16.3 …" LoF entries.

lof_16_2_idx = None
lof_16_3_idx = None
for i, p in enumerate(paras):
    t = p.text.strip()
    if t.startswith('Figure 16.2') and i < 200:
        lof_16_2_idx = i
    if t.startswith('Figure 16.3') and i < 200:
        lof_16_3_idx = i

print(f'LoF Figure 16.2 at para {lof_16_2_idx}: "{paras[lof_16_2_idx].text.strip()[:60]}"')
print(f'LoF Figure 16.3 at para {lof_16_3_idx}: "{paras[lof_16_3_idx].text.strip()[:60]}"')

removed_count = 0
if lof_16_2_idx is not None and lof_16_3_idx is not None:
    # Any image paragraphs between these two LoF entries should be removed
    for i in range(lof_16_2_idx + 1, lof_16_3_idx):
        p = paras[i]
        if has_drawing(p._p):
            p._p.getparent().remove(p._p)
            removed_count += 1
            print(f'  ✓ Removed misplaced image paragraph at (original) index {i}')

if removed_count == 0:
    print('  (no misplaced image found in LoF section — may already be clean)')

# Rebuild para list after removals
paras = doc.paragraphs

# ── Step 2: Find where to insert Figure 16.3 body caption ────────────────────
# Insert the caption just before "16.4 Research Question Evidence" heading
# which appears in the body (past para 200).

insert_before_idx = None
for i, p in enumerate(paras):
    if i < 200:
        continue
    t = p.text.strip()
    if t.startswith('16.4 Research Question Evidence'):
        insert_before_idx = i
        break

if insert_before_idx is None:
    print('ERROR: Could not find "16.4 Research Question Evidence" paragraph.')
    exit(1)

print(f'Will insert Figure 16.3 caption before para {insert_before_idx}: '
      f'"{paras[insert_before_idx].text.strip()[:60]}"')

# Build the new caption paragraph with the same style as other figure captions
# (Caption style or Normal — we'll copy the style from Figure 16.2 body caption)

fig_16_2_cap = None
for p in paras:
    if p.text.strip().startswith('Figure 16.2:') and paras.index(p) > 200:
        fig_16_2_cap = p
        break

if fig_16_2_cap is None:
    # Fallback: find the last Figure 16.2 paragraph
    for p in paras:
        if p.text.strip().startswith('Figure 16.2'):
            fig_16_2_cap = p

# Clone the XML of the Figure 16.2 caption and change its text
target_p_elem = paras[insert_before_idx]._p

new_p = OxmlElement('w:p')

# Copy paragraph properties (style) from Figure 16.2 caption if available
if fig_16_2_cap is not None:
    src_pPr = fig_16_2_cap._p.find(W_PPR)
    if src_pPr is not None:
        new_p.append(copy.deepcopy(src_pPr))
    # Copy run(s) from Figure 16.2 caption, changing the text
    for r in fig_16_2_cap._p.findall(qn('w:r')):
        new_r = copy.deepcopy(r)
        # Replace the text content in the new run
        for t_elem in new_r.findall(qn('w:t')):
            new_r.remove(t_elem)
        t_elem = OxmlElement('w:t')
        # We'll set full text in the first run, delete extra runs
        new_p.append(new_r)
        break  # take only first run as template
    # Set the text
    runs_in_new = new_p.findall(qn('w:r'))
    if runs_in_new:
        t_elem = OxmlElement('w:t')
        t_elem.text = 'Figure 16.3: AI Intent Detection Accuracy by Tool Category'
        t_elem.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
        runs_in_new[0].append(t_elem)
    else:
        # Fallback: create a bare run
        r_elem = OxmlElement('w:r')
        t_elem = OxmlElement('w:t')
        t_elem.text = 'Figure 16.3: AI Intent Detection Accuracy by Tool Category'
        r_elem.append(t_elem)
        new_p.append(r_elem)
else:
    # No template — build a minimal paragraph
    r_elem = OxmlElement('w:r')
    t_elem = OxmlElement('w:t')
    t_elem.text = 'Figure 16.3: AI Intent Detection Accuracy by Tool Category'
    r_elem.append(t_elem)
    new_p.append(r_elem)

# Insert the new paragraph BEFORE the "16.4 Research Question Evidence" heading
target_p_elem.addprevious(new_p)
print(f'  ✓ Inserted "Figure 16.3: AI Intent Detection Accuracy by Tool Category" '
      f'before "16.4 Research Question Evidence"')

# ── Save ──────────────────────────────────────────────────────────────────────
doc.save(DOCX)
print(f'\n✅ Saved: {DOCX}')
print('   Next step: run python3 thesis-output/insert_figures.py')
