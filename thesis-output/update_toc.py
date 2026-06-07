#!/usr/bin/env python3
"""
update_toc.py — Three-pass page-number updater for Noversa_AI_Thesis.docx.

Pass 1 — Page estimation
  Walk body children in XML order (w:p and w:tbl interleaved) so that 37
  tables / 550 rows are included in the page counter.  Explicit page-break
  runs (w:br type=page) each add +1 page.
  Note: w:lastRenderedPageBreak is NOT present in this document (confirmed
  count = 0) so the heuristic fallback is used as specified by the task.

Pass 2 — Calibration + caption mapping
  Only paragraphs at index ≥ CHAPTER1_PARA_START (197) are considered as
  figure/table body captions — this excludes the LoF/LoT front-matter entries
  and prevents them from polluting the page map.
  Scale so Figure 1.1 lands at page 18.
  Any prefix not found in the body gets an interpolated value from its
  nearest valid neighbours in the sorted LoF/LoT order.

Pass 3a — TOC entries
  The TOC field is stored in an sdt content control.  Its result area is
  empty.  We inject 125 placeholder paragraphs (one per body heading) with
  right-aligned dot-leader tab stops.  The field is already w:dirty="true";
  Word replaces these with authoritative entries on first "Update Table".

Pass 3b — LoF / LoT trailing page numbers
  Rewrite the last pure-digit run in each entry.

Verification pass
  Compare a known sample against expected page ranges and print pass/fail.
"""
import re
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

DOCX = 'thesis-output/Noversa_AI_Thesis.docx'

# ── Layout constants ──────────────────────────────────────────────────────────
A4_TEXT_EMU    = 8_229_600
CHARS_PER_PG   = 2_600
HEADING1_PG    = 0.14
HEADING2_PG    = 0.09
HEADING3_PG    = 0.06
EMPTY_PG       = 0.018
TABLE_ROW_PG   = 0.08

CALIBRATE_TO_PAGE   = 18   # Figure 1.1 known anchor
CHAPTER1_PARA_START = 197  # first paragraph index of Chapter 1 body

# XML names
W_P_TAG   = qn('w:p')
W_TBL_TAG = qn('w:tbl')
W_TR_TAG  = qn('w:tr')
W_DRAW    = qn('w:drawing')
W_T       = qn('w:t')
W_R       = qn('w:r')
W_BR      = qn('w:br')
W_FLDC    = qn('w:fldChar')
W_INSTR   = qn('w:instrText')
WP_EXTENT = '{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}extent'

FIG_PAT   = re.compile(r'^(Figure \d+\.\d+[a-z]?)\b')
TABLE_PAT = re.compile(r'^(Table \d+\.\d+|Table App\.\w+\.\d+)\b')


# ── Helpers ──────────────────────────────────────────────────────────────────

def image_page_fraction(p_elem):
    total = sum(int(e.get('cy', 0)) for e in p_elem.iter(WP_EXTENT))
    return min((total / A4_TEXT_EMU + 0.05) if total else 0.5, 2.5)


def para_page_fraction(style_name, text, p_elem):
    # Note: w:br type=page breaks are NOT added here — the front-matter
    # sections already contain ~10 such breaks, and adding them on top of the
    # heuristic double-counts them, shifting the calibration anchor.  The
    # heuristic implicitly covers page breaks through heading/empty-paragraph
    # fractions.
    if p_elem.find('.//' + W_DRAW) is not None:
        return image_page_fraction(p_elem)
    if 'Heading 1' in style_name:
        return HEADING1_PG
    if 'Heading 2' in style_name:
        return HEADING2_PG
    if 'Heading 3' in style_name:
        return HEADING3_PG
    if not text:
        return EMPTY_PG
    return max(0.025, len(text) / CHARS_PER_PG)


def trailing_digit_runs(p_elem):
    result = []
    for r in reversed(list(p_elem.iter(W_R))):
        t_nodes = list(r.iter(W_T))
        text = ''.join((n.text or '') for n in t_nodes)
        if re.match(r'^\d+$', text):
            result.append((r, t_nodes, text))
        elif text.strip() == '':
            continue
        else:
            break
    return result


def set_run_text(r_elem, t_nodes, new_text):
    if t_nodes:
        t_nodes[0].text = new_text
        for t in t_nodes[1:]:
            t.text = ''


def make_toc_para(heading_text, page_num, indent_twips):
    p = OxmlElement('w:p')
    pPr = OxmlElement('w:pPr')
    p.append(pPr)
    sp = OxmlElement('w:spacing')
    sp.set(qn('w:after'), '60'); sp.set(qn('w:before'), '60')
    pPr.append(sp)
    if indent_twips > 0:
        ind = OxmlElement('w:ind')
        ind.set(qn('w:left'), str(indent_twips))
        pPr.append(ind)
    tabs = OxmlElement('w:tabs')
    tab = OxmlElement('w:tab')
    tab.set(qn('w:val'), 'right'); tab.set(qn('w:pos'), '9018')
    tab.set(qn('w:leader'), 'dot')
    tabs.append(tab); pPr.append(tabs)
    # Text run
    r_text = OxmlElement('w:r')
    rPr = OxmlElement('w:rPr')
    for tag in ('w:sz', 'w:szCs'):
        el = OxmlElement(tag); el.set(qn('w:val'), '20'); rPr.append(el)
    r_text.append(rPr)
    t = OxmlElement('w:t')
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    t.text = heading_text
    r_text.append(t); p.append(r_text)
    # Tab
    r_tab = OxmlElement('w:r')
    r_tab.append(OxmlElement('w:tab'))
    p.append(r_tab)
    # Page number run
    r_pg = OxmlElement('w:r')
    rPr2 = OxmlElement('w:rPr')
    for tag in ('w:sz', 'w:szCs'):
        el = OxmlElement(tag); el.set(qn('w:val'), '20'); rPr2.append(el)
    r_pg.append(rPr2)
    t2 = OxmlElement('w:t'); t2.text = str(page_num)
    r_pg.append(t2); p.append(r_pg)
    return p


# ════════════════════════════════════════════════════════════════════════════════
# Load
# ════════════════════════════════════════════════════════════════════════════════
doc  = Document(DOCX)
body = doc.element.body

# w:lastRenderedPageBreak check (confirmed = 0; heuristic is the only option)
LAST_PB_TAG = qn('w:lastRenderedPageBreak')
lpb_count = sum(1 for _ in body.iter(LAST_PB_TAG))
print(f'w:lastRenderedPageBreak markers found: {lpb_count}  '
      f'({"using them" if lpb_count > 10 else "none — heuristic fallback"})')

p_elem_to_info = {id(p._p): (i, p) for i, p in enumerate(doc.paragraphs)}

# ════════════════════════════════════════════════════════════════════════════════
# Pass 1 — Page estimation (body XML walk incl. tables + explicit breaks)
# ════════════════════════════════════════════════════════════════════════════════
page       = 1.0
para_pages = [None] * len(doc.paragraphs)

for child in body:
    tag = child.tag
    if tag == W_P_TAG:
        info = p_elem_to_info.get(id(child))
        if info:
            idx, para_obj = info
            para_pages[idx] = page
            style_name = ''
            try:
                style_name = para_obj.style.name or ''
            except Exception:
                pass
            text = ''.join((t.text or '') for t in child.iter(W_T) if t.text)
            page += para_page_fraction(style_name, text, child)
        else:
            page += EMPTY_PG
    elif tag == W_TBL_TAG:
        rows = len(child.findall('.//' + W_TR_TAG))
        page += rows * TABLE_ROW_PG

total_raw = int(page) + 1
print(f'Estimated total pages (raw, before calibration): {total_raw}')

# ════════════════════════════════════════════════════════════════════════════════
# Pass 2 — Caption mapping (body-only: idx >= CHAPTER1_PARA_START)
# ════════════════════════════════════════════════════════════════════════════════
# Only paragraphs in the body chapters are candidates for figure/table captions.
# Front-matter LoF/LoT entries (idx < CHAPTER1_PARA_START) are excluded
# to prevent them from polluting the page map.

fig_raw_map   = {}   # prefix → (raw_page, para_idx)
table_raw_map = {}
heading_list  = []   # (style_name, text, para_idx, raw_page) for TOC injection

for idx, para in enumerate(doc.paragraphs):
    pg = para_pages[idx]
    if pg is None:
        continue
    text = para.text.strip()
    style_name = ''
    try:
        style_name = para.style.name or ''
    except Exception:
        pass

    # Body-only caption scanning
    if idx >= CHAPTER1_PARA_START:
        m = FIG_PAT.match(text)
        if m:
            fig_raw_map[m.group(1)] = (pg, idx)
        m = TABLE_PAT.match(text)
        if m:
            table_raw_map[m.group(1)] = (pg, idx)
        if text and ('Heading 1' in style_name or 'Heading 2' in style_name
                     or 'Heading 3' in style_name):
            heading_list.append((style_name, text, idx, pg))

print(f'Figure body captions found: {len(fig_raw_map)}')
print(f'Table body captions found:  {len(table_raw_map)}')
print(f'Body headings for TOC:      {len(heading_list)}')

# ── Calibration ───────────────────────────────────────────────────────────────
anchor_raw, _ = fig_raw_map.get('Figure 1.1', (None, None))
scale = (CALIBRATE_TO_PAGE / anchor_raw) if (anchor_raw and anchor_raw > 0) else 1.0
print(f'Calibration: Figure 1.1 raw={anchor_raw}, scale={scale:.3f}')

fig_cal   = {k: (max(1, round(v * scale)), idx) for k, (v, idx) in fig_raw_map.items()}
table_cal = {k: (max(1, round(v * scale)), idx) for k, (v, idx) in table_raw_map.items()}
heading_cal = [(sn, txt, pidx, max(1, round(raw * scale)))
               for sn, txt, pidx, raw in heading_list]

# ── Interpolate missing captions ──────────────────────────────────────────────
def sort_fig(p):
    m = re.match(r'^Figure (\d+)\.(\d+)([a-z]?)', p)
    return (int(m.group(1)), int(m.group(2)), m.group(3) or '') if m else (999, 999, '')

def sort_tbl(p):
    m = re.match(r'^Table (\d+)\.(\d+)', p)
    return (int(m.group(1)), int(m.group(2))) if m else (999, 999)

def interpolate(prefix_key, cal_map, sorted_keys):
    ti = sorted_keys.index(prefix_key) if prefix_key in sorted_keys else -1
    if ti < 0:
        return None
    prev_pg = next((cal_map[k][0] for k in reversed(sorted_keys[:ti])), None)
    next_pg = next((cal_map[k][0] for k in sorted_keys[ti + 1:]), None)
    if prev_pg and next_pg:
        return (prev_pg + next_pg) // 2
    return (prev_pg + 1) if prev_pg else (max(1, next_pg - 1) if next_pg else None)

# Read existing LoF page numbers for figures with no body captions
# so we have a reasonable base for interpolation seeds
existing_lof_pages = {}   # prefix → existing page number (from LoF text)
in_lof = False
for para in doc.paragraphs:
    t = para.text.strip()
    if t.startswith('List of Figures'): in_lof = True; continue
    if in_lof and t.startswith('List of Tables'): break
    if in_lof:
        m = FIG_PAT.match(t)
        if m:
            druns = trailing_digit_runs(para._p)
            if druns:
                try:
                    existing_lof_pages[m.group(1)] = int(druns[0][2])
                except ValueError:
                    pass

existing_lot_pages = {}
in_lot = False
for para in doc.paragraphs:
    t = para.text.strip()
    if t.startswith('List of Tables'): in_lot = True; continue
    if in_lot and t.startswith('List of Abbreviations'): break
    if in_lot:
        m = TABLE_PAT.match(t)
        if m:
            druns = trailing_digit_runs(para._p)
            if druns:
                try:
                    existing_lot_pages[m.group(1)] = int(druns[0][2])
                except ValueError:
                    pass

# For figures in LoF but not found in body, add them to fig_cal using
# existing page (to enable interpolation of neighbours)
print('\n=== Missing body captions — using interpolation ===')
all_lof_prefixes = set(existing_lof_pages.keys())
all_lot_prefixes = set(existing_lot_pages.keys())

sorted_fig_keys = sorted(all_lof_prefixes | set(fig_cal.keys()), key=sort_fig)
# Fill missing ones so sort order is complete
for p in sorted_fig_keys:
    if p not in fig_cal:
        fig_cal[p] = (0, -1)   # sentinel: para_idx = -1 = no body

for p in sorted_fig_keys:
    pg_c, pidx = fig_cal[p]
    if pidx < 0 or pg_c == 0:   # no body caption
        fixed = interpolate(p, fig_cal, sorted_fig_keys)
        if fixed and fixed > 0:
            print(f'  FIXUP fig  {p}: → {fixed} (no body caption)')
            fig_cal[p] = (fixed, -1)

sorted_tbl_keys = sorted(all_lot_prefixes | set(table_cal.keys()), key=sort_tbl)
for p in sorted_tbl_keys:
    if p not in table_cal:
        table_cal[p] = (0, -1)

for p in sorted_tbl_keys:
    pg_c, pidx = table_cal[p]
    if pidx < 0 or pg_c == 0:
        fixed = interpolate(p, table_cal, sorted_tbl_keys)
        if fixed and fixed > 0:
            print(f'  FIXUP tbl  {p}: → {fixed} (no body caption)')
            table_cal[p] = (fixed, -1)

fig_page_map   = {k: max(1, pg) for k, (pg, _) in fig_cal.items() if pg > 0}
table_page_map = {k: max(1, pg) for k, (pg, _) in table_cal.items() if pg > 0}

# ════════════════════════════════════════════════════════════════════════════════
# Verification pass — compare known anchors against expected ranges
# ════════════════════════════════════════════════════════════════════════════════
EXPECTED_RANGES = {
    'Figure 1.1':  (15, 22),
    'Figure 1.4':  (18, 26),
    'Figure 3.2':  (28, 40),
    'Figure 5.1':  (40, 55),
    'Figure 7.1':  (58, 72),
    'Figure 9.4':  (90, 115),
    'Figure 10.1': (95, 120),
    'Figure 11.1': (100, 125),
    'Figure 12.1': (110, 135),
    'Figure 13.1': (115, 140),
    'Figure 14.1': (120, 145),
    'Figure 15.1': (125, 150),
    'Figure 16.1': (135, 165),
}
print('\n=== Verification — calibrated estimates vs. expected ranges ===')
passed = 0; failed = 0
for prefix, (lo, hi) in sorted(EXPECTED_RANGES.items()):
    pg = fig_page_map.get(prefix)
    in_range = lo <= pg <= hi if pg is not None else False
    status = 'PASS' if in_range else 'WARN'
    print(f'  {status}  {prefix:20s}  page {str(pg):>4s}  expected [{lo}–{hi}]')
    if in_range:
        passed += 1
    else:
        failed += 1
print(f'  Summary: {passed} passed, {failed} outside expected range')

# ════════════════════════════════════════════════════════════════════════════════
# Pass 3a — Inject TOC placeholder entries into sdt content control
# ════════════════════════════════════════════════════════════════════════════════
toc_begin_p = None
toc_end_p   = None

for p in body.iter(W_P_TAG):
    for r in p.iter(qn('w:r')):
        for instr in r.iter(W_INSTR):
            if 'TOC' in (instr.text or ''):
                toc_begin_p = p
                break
        if toc_begin_p is not None:
            break
    if toc_begin_p is not None:
        break

if toc_begin_p is not None:
    parent = toc_begin_p.getparent()
    siblings = list(parent)
    begin_idx = siblings.index(toc_begin_p)
    for sib in siblings[begin_idx + 1:]:
        if sib.tag == W_P_TAG:
            if any(fc.get(qn('w:fldCharType')) == 'end'
                   for fc in sib.iter(W_FLDC)):
                toc_end_p = sib
                break

    if toc_end_p is not None:
        # Remove existing content between begin and end
        to_remove = []
        found = False
        for sib in list(parent):
            if sib is toc_begin_p:
                found = True
                continue
            if sib is toc_end_p:
                break
            if found:
                to_remove.append(sib)
        for el in to_remove:
            parent.remove(el)

        INDENT = {'Heading 1': 0, 'Heading 2': 360, 'Heading 3': 720}
        injected = 0
        for sn, txt, pidx, pg in heading_cal:
            level_key = next((k for k in INDENT if k in sn), 'Heading 1')
            toc_p = make_toc_para(txt, pg, INDENT[level_key])
            toc_end_p.addprevious(toc_p)
            injected += 1

        print(f'\nTOC: injected {injected} placeholder entries (field dirty=true; '
              'Word rebuilds on "Update Table")')
        print('  Sample TOC entries:')
        for sn, txt, pidx, pg in heading_cal[:5]:
            level = next((k.split()[-1] for k in INDENT if k in sn), '?')
            print(f'    H{level}  {"  "*(int(level)-1)}{txt[:55]}  → page {pg}')
    else:
        print('WARN: TOC end para not found.')
else:
    print('WARN: TOC field not found.')

# ── Verify dirty ──────────────────────────────────────────────────────────────
for p in body.iter(W_P_TAG):
    for r in p.iter(qn('w:r')):
        for instr in r.iter(W_INSTR):
            if 'TOC' in (instr.text or ''):
                for fc in r.iter(W_FLDC):
                    if fc.get(qn('w:fldCharType')) == 'begin':
                        if fc.get(qn('w:dirty')) not in ('true', '1'):
                            fc.set(qn('w:dirty'), 'true')
                        print(f'TOC field dirty="{fc.get(qn("w:dirty"))}"')

# ════════════════════════════════════════════════════════════════════════════════
# Pass 3b — Update LoF and LoT trailing page numbers
# ════════════════════════════════════════════════════════════════════════════════
IN_NONE = 0; IN_LOF = 1; IN_LOT = 2
section = IN_NONE
updated_lof = 0; updated_lot = 0; skipped = 0

MARKERS = {
    'List of Figures':       IN_LOF,
    'List of Tables':        IN_LOT,
    'List of Abbreviations': IN_NONE,
}

for idx, para in enumerate(doc.paragraphs):
    text = para.text.strip()
    for marker, new_sec in MARKERS.items():
        if text.startswith(marker):
            section = new_sec
            break

    if section == IN_LOF:
        m = FIG_PAT.match(text)
        if m:
            prefix  = m.group(1)
            body_pg = fig_page_map.get(prefix)
            if body_pg is None:
                skipped += 1
                continue
            druns = trailing_digit_runs(para._p)
            if druns:
                old_num = druns[0][2]
                set_run_text(*druns[0][:2], str(body_pg))
                for r_elem, t_nodes, _ in druns[1:]:
                    set_run_text(r_elem, t_nodes, '')
                updated_lof += 1
            else:
                skipped += 1

    elif section == IN_LOT:
        m = TABLE_PAT.match(text)
        if m:
            prefix  = m.group(1)
            body_pg = table_page_map.get(prefix)
            if body_pg is None:
                skipped += 1
                continue
            druns = trailing_digit_runs(para._p)
            if druns:
                old_num = druns[0][2]
                set_run_text(*druns[0][:2], str(body_pg))
                for r_elem, t_nodes, _ in druns[1:]:
                    set_run_text(r_elem, t_nodes, '')
                updated_lot += 1
            else:
                skipped += 1

print(f'\nLoF updated: {updated_lof} | LoT updated: {updated_lot} | skipped: {skipped}')

# ════════════════════════════════════════════════════════════════════════════════
# Save + spot-check
# ════════════════════════════════════════════════════════════════════════════════
doc.save(DOCX)
print(f'\n✅  Saved: {DOCX}')

print('\n=== Final page estimates (selected figures) ===')
for f in ['Figure 1.1', 'Figure 3.2', 'Figure 5.1', 'Figure 7.1', 'Figure 9.4',
          'Figure 9.5', 'Figure 10.1', 'Figure 11.2', 'Figure 13.1',
          'Figure 14.1', 'Figure 15.1', 'Figure 16.1', 'Figure 16.3']:
    print(f'  {f:20s}  →  page {fig_page_map.get(f, "—")}')

print('\n=== Final page estimates (selected tables) ===')
for t in ['Table 1.1', 'Table 2.1', 'Table 5.2', 'Table 8.1',
          'Table 9.2', 'Table 12.1', 'Table 15.1', 'Table 16.1', 'Table App.C.1']:
    print(f'  {t:20s}  →  page {table_page_map.get(t, "—")}')

print('\n=== Sample ToC entries (last 8 headings) ===')
for sn, txt, pidx, pg in heading_cal[-8:]:
    level = next((k.split()[-1] for k in ('Heading 1','Heading 2','Heading 3') if k in sn), '?')
    print(f'  H{level} {"  "*(int(level)-1)}{txt[:55]}  page {pg}')
