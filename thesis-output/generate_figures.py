#!/usr/bin/env python3
"""
Generate all 12 thesis figures for Noversa AI thesis.
Academic professional color palette (NOT Noversa brand colors).
300 DPI, exact canvas dimensions, no bbox_inches cropping.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch, Ellipse
import numpy as np
import os

# ── Color palette (academic, NOT Noversa brand) ────────────────────────────────
DEEP   = '#1e3a8a'   # entity/class headers, system boundaries, external entities
STEEL  = '#3b82f6'   # process shapes, arrows, UC ellipse borders
PURPLE = '#7c3aed'   # decision diamonds, «include»/«extend» labels
TEAL   = '#0d9488'   # DFD arrows, FK arrows, swimlane bars
AMBER  = '#f59e0b'   # PK star ★, BIDIR arrows in stakeholder diagram
LIGHT  = '#eff6ff'   # shape interior fills, action node backgrounds
LGRAY  = '#f1f5f9'   # diagram canvas background, method sections
TDARK  = '#1e293b'   # all primary labels
TMID   = '#475569'   # secondary labels, multiplicity, arrow labels
WHITE  = '#ffffff'   # text on colored fills
BORDER = '#cbd5e1'   # subtle borders, legend boxes

OUT = 'thesis-output/figures'
os.makedirs(OUT, exist_ok=True)

# ── Target dimensions at 300 DPI ──────────────────────────────────────────────
# figsize = (target_px_W / 300, target_px_H / 300)
FS = {
    'fig_1_1':  (2600/300, 1600/300),
    'fig_3_2':  (1950/300, 650/300),
    'fig_4_1':  (2600/300, 1300/300),
    'fig_5_1':  (1950/300, 1300/300),
    'fig_5_2':  (1950/300, 1800/300),
    'fig_6_1':  (1950/300, 1900/300),
    'fig_6_8':  (1950/300, 1950/300),
    'fig_7_1':  (2600/300, 1900/300),
    'fig_9_5':  (2600/300, 1300/300),
    'fig_10_1': (1950/300, 1300/300),
    'fig_10_2': (2800/300, 1900/300),
    'fig_10_3': (2600/300, 1500/300),
    'fig_10_4': (2600/300, 1500/300),
    'fig_11_1': (1950/300, 2600/300),
    'fig_11_2': (1950/300, 3200/300),
    'fig_11_3': (1950/300, 2400/300),
    'fig_12_1': (2800/300, 1900/300),
    'fig_12_2': (2800/300, 1700/300),
    'fig_12_3': (2400/300, 1500/300),
    'fig_13_1': (3400/300, 2200/300),
    'fig_13_2': (3400/300, 2000/300),
    'fig_13_3': (3400/300, 2000/300),
    'fig_14_1': (3400/300, 1900/300),
    'fig_15_1': (2600/300, 1700/300),
    'fig_16_1': (2600/300, 1500/300),
    'fig_16_2': (3200/300, 2000/300),
    'fig_16_3': (2600/300, 1700/300),
}
DPI = 300


def savefig(name):
    """Save figure at 300 DPI, exact canvas size (no bbox_inches='tight')."""
    path = f'{OUT}/{name}.png'
    plt.savefig(path, dpi=DPI, facecolor=LGRAY)
    plt.close()
    from PIL import Image
    px = Image.open(path).size
    print(f'  ✓ {name}.png  {px[0]}×{px[1]} px @ {DPI} DPI')


# ── Shared helpers ──────────────────────────────────────────────────────────────

def rbox(ax, x, y, w, h, color, ec=None, label='', fs=5.5, tc=WHITE, lw=1.0, pad=0.02):
    """Rounded rectangle with optional centred label."""
    ec = ec or color
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                                boxstyle=f"round,pad={pad}",
                                fc=color, ec=ec, lw=lw, zorder=2))
    if label:
        ax.text(x+w/2, y+h/2, label, ha='center', va='center',
                fontsize=fs, color=tc, fontweight='bold', zorder=3,
                multialignment='center')


def arr(ax, x1, y1, x2, y2, color=TEAL, lw=1.0, label='', loff=(0, 0),
        dashed=False, bidir=False, hw=0.06, hl=0.08, fs=4.0):
    """Arrow with optional centred label."""
    ls = 'dashed' if dashed else 'solid'
    kw = dict(arrowstyle=f'->,head_width={hw},head_length={hl}',
              color=color, lw=lw, linestyle=ls)
    ax.annotate('', xy=(x2, y2), xytext=(x1, y1), arrowprops=kw, zorder=3)
    if bidir:
        ax.annotate('', xy=(x1, y1), xytext=(x2, y2), arrowprops=kw, zorder=3)
    if label:
        mx, my = (x1+x2)/2+loff[0], (y1+y2)/2+loff[1]
        ax.text(mx, my, label, ha='center', va='center', fontsize=fs,
                color=TMID, style='italic', zorder=4,
                bbox=dict(fc=WHITE, ec='none', alpha=0.92, pad=0.8,
                          boxstyle='round,pad=0.15'))


def polyarr(ax, pts, color=TEAL, lw=1.0, label='', fs=4.0, hw=0.06, hl=0.08, dashed=False):
    """Arrow through list of (x,y) waypoints; arrowhead at last segment."""
    ls = 'dashed' if dashed else 'solid'
    for i in range(len(pts)-1):
        x1, y1 = pts[i]
        x2, y2 = pts[i+1]
        if i < len(pts)-2:
            ax.plot([x1, x2], [y1, y2], color=color, lw=lw, linestyle=ls, zorder=2)
        else:
            kw = dict(arrowstyle=f'->,head_width={hw},head_length={hl}',
                      color=color, lw=lw, linestyle=ls)
            ax.annotate('', xy=(x2, y2), xytext=(x1, y1), arrowprops=kw, zorder=3)
    if label and len(pts) >= 2:
        mid = len(pts)//2
        mx = (pts[mid-1][0]+pts[mid][0])/2
        my = (pts[mid-1][1]+pts[mid][1])/2
        ax.text(mx, my, label, ha='center', va='center', fontsize=fs,
                color=TMID, fontweight='bold', zorder=5,
                bbox=dict(fc=WHITE, ec=color, alpha=0.95, lw=0.6,
                          boxstyle='round,pad=0.15'))


def dstore(ax, x, y, w, h, label, fs=4.5):
    """DFD data store: open-ended H-rectangle (no right border)."""
    ax.add_patch(plt.Rectangle((x, y), w, h, fc=LIGHT, ec='none', zorder=2))
    lkw = dict(color=DEEP, lw=1.0, zorder=3, solid_capstyle='round')
    ax.plot([x, x+w], [y+h, y+h], **lkw)
    ax.plot([x, x+w], [y, y], **lkw)
    ax.plot([x, x], [y, y+h], **lkw)
    if label:
        ax.text(x+w/2, y+h/2, label, ha='center', va='center',
                fontsize=fs, fontweight='bold', color=TDARK, zorder=4,
                multialignment='center')


def actor(ax, cx, cy, sc=1.0, label='', fs=4.5):
    """UML stick figure actor."""
    r  = 0.13*sc
    bh = 0.35*sc
    ah = 0.22*sc
    lh = 0.28*sc
    ax.add_patch(Ellipse((cx, cy), r*2, r*2, fc=LGRAY, ec=DEEP, lw=1.0, zorder=3))
    kw = dict(color=DEEP, lw=1.0, zorder=3, solid_capstyle='round')
    ax.plot([cx, cx], [cy-r, cy-r-bh], **kw)
    ax.plot([cx-ah, cx+ah], [cy-r-0.1*sc, cy-r-0.1*sc], **kw)
    ax.plot([cx, cx-lh], [cy-r-bh, cy-r-bh-lh], **kw)
    ax.plot([cx, cx+lh], [cy-r-bh, cy-r-bh-lh], **kw)
    if label:
        ax.text(cx, cy-r-bh-lh-0.06*sc, label, ha='center', va='top',
                fontsize=fs, fontweight='bold', color=TDARK, zorder=3,
                multialignment='center')


def uce(ax, cx, cy, rx, ry, label, fs=4.5):
    """UML use-case ellipse (LIGHT fill, STEEL border)."""
    ax.add_patch(Ellipse((cx, cy), rx*2, ry*2, fc=LIGHT, ec=STEEL, lw=1.0, zorder=2))
    ax.text(cx, cy, label, ha='center', va='center', fontsize=fs,
            color=TDARK, zorder=3, multialignment='center')


def title_bar(ax, x, y, w, h, text, fs=6.5):
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                                boxstyle="round,pad=0.02", fc=DEEP, ec='none', lw=0, zorder=4))
    ax.text(x+w/2, y+h/2, text, ha='center', va='center',
            fontsize=fs, fontweight='bold', color=WHITE, zorder=5)


# ══════════════════════════════════════════════════════════════════════════════
# Figure 3.2 — Agile Sprint Timeline
# Spec: 1950×650 px, ALL sprint bars = STEEL_BLUE
# ══════════════════════════════════════════════════════════════════════════════
def fig_3_2():
    fig, ax = plt.subplots(figsize=FS['fig_3_2'], facecolor=LGRAY)
    ax.set_xlim(0, 20)
    ax.set_ylim(-0.6, 5.5)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0.1, 4.92, 19.8, 0.44,
              'Agile Development Sprint Timeline  —  January to June 2025', fs=6.0)

    # TASK SPEC: "each sprint a STEEL_BLUE bar with white text"
    sprints = [
        (4, 'Sprint 1', 'Foundation', 'Auth · DB Schema · Session · Zod validation', 0, 2),
        (3, 'Sprint 2', 'Noversa Chat AI', '[TOOL_READY] · 20+ PDF Tools · SSE streaming', 3, 3),
        (2, 'Sprint 3', 'Noversa LaTeX', 'Yjs CRDT · Monaco Editor · KaTeX · OMML pipeline', 7, 3),
        (1, 'Sprint 4', 'Noversa CalmFlow', 'Pebble AI · 12-block rules · Goal decomposition', 11, 3),
        (0, 'Sprint 5', 'Testing & Deployment', 'Unit · Integration · Load · UAT · CI/CD', 15, 2),
    ]
    BH = 0.72
    for row, sn, title, detail, start, dur in sprints:
        y0 = row + (1-BH)/2
        # ALL bars are STEEL_BLUE per spec
        ax.add_patch(FancyBboxPatch((start, y0), dur, BH,
                                    boxstyle="round,pad=0.02",
                                    fc=STEEL, ec=WHITE, lw=1.0, zorder=3))
        ax.text(start+dur/2, y0+BH*0.73, sn,
                ha='center', va='center', fontsize=5.0, fontweight='bold', color=WHITE, zorder=4)
        ax.text(start+dur/2, y0+BH*0.46, title,
                ha='center', va='center', fontsize=4.2, color=WHITE, fontweight='bold', zorder=4)
        ax.text(start+dur/2, y0+BH*0.20, detail,
                ha='center', va='center', fontsize=3.8, color=WHITE, alpha=0.95, zorder=4,
                multialignment='center')

    # Month grid
    months = [('Jan', 0), ('Feb', 4.3), ('Mar', 8.7), ('Apr', 13.0), ('May', 15.7), ('Jun', 17.4)]
    for m, wk in months:
        ax.axvline(wk, ymin=0.08, ymax=0.87, color=TMID, lw=0.5, ls='--', alpha=0.45, zorder=1)
        ax.text(wk, -0.28, m, ha='center', va='center', fontsize=5.0, fontweight='bold', color=TDARK)

    # Sprint row labels on left
    for row, sn, *_ in sprints:
        ax.text(-0.2, row+0.5, sn, ha='right', va='center', fontsize=4.0, color=TDARK)

    plt.tight_layout(pad=0.1)
    savefig('fig_3_2')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 5.1 — Stakeholder Context Diagram
# Spec: 1950×1300 px, centre=DEEP, surrounding=STEEL, arrows=AMBER bidir
# ══════════════════════════════════════════════════════════════════════════════
def fig_5_1():
    fig, ax = plt.subplots(figsize=FS['fig_5_1'], facecolor=LGRAY)
    ax.set_xlim(-7, 7)
    ax.set_ylim(-4.0, 4.6)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, -7, 3.85, 14, 0.52,
              'Stakeholder Context Diagram  —  Noversa AI System', fs=6.0)

    # Centre ellipse: DEEP_BLUE fill, WHITE text
    ax.add_patch(Ellipse((0, 0), 3.0, 1.6, fc=DEEP, ec=DEEP, lw=2, zorder=3))
    ax.text(0, 0, 'Noversa AI\nSystem', ha='center', va='center',
            fontsize=6.5, fontweight='bold', color=WHITE, zorder=4, multialignment='center')

    # Six stakeholder ellipses at radius R
    stkh = [
        (150, 'LaTeX\nAuthor',          'LaTeX edits /\nCollaboration', 'AI suggestions /\nKaTeX preview'),
        ( 30, 'Neurodiverse\nUser',     'Goals / Chat\nmessages',       'Task list /\nPebble responses'),
        (210, 'End User /\nStudent',    'NL requests /\nFile uploads',  'Processed PDFs /\nDownload URLs'),
        (330, 'Professional\nUser',     'Bulk file\nrequests',          'Batch results /\nStatus updates'),
        (  0, 'System\nAdministrator',  'Config /\nUser management',   'Status /\nAudit logs'),
        (270, 'Academic\nSupervisor',   'Feedback /\nRequirements',     'Documentation /\nReports'),
    ]
    R = 3.1

    for angle, name, inflow, outflow in stkh:
        rad = np.radians(angle)
        ex = R * np.cos(rad)
        ey = R * np.sin(rad)

        # Surrounding ellipses: STEEL fill, WHITE text
        ax.add_patch(Ellipse((ex, ey), 2.6, 1.3, fc=STEEL, ec=DEEP, lw=1.5, zorder=3))
        ax.text(ex, ey, name, ha='center', va='center', fontsize=5.0,
                fontweight='bold', color=WHITE, zorder=4, multialignment='center')

        # Arrow: AMBER bidirectional (spec: "AMBER bidirectional arrows")
        ux, uy = ex/R, ey/R
        sx, sy = 1.5*ux, 0.8*uy
        ex2, ey2 = ex - 1.3*ux, ey - 0.65*uy
        arr(ax, sx, sy, ex2, ey2, color=AMBER, lw=1.5, bidir=True, hw=0.07, hl=0.09)

        # Flow labels
        mx, my = (sx+ex2)/2, (sy+ey2)/2
        perp = np.radians(angle+90)
        px, py = 0.38*np.cos(perp), 0.38*np.sin(perp)
        ax.text(mx+px, my+py, inflow, ha='center', va='center', fontsize=3.5,
                color=TMID, style='italic', zorder=5,
                bbox=dict(fc=WHITE, ec='none', alpha=0.8, pad=0.3, boxstyle='round,pad=0.1'))
        ax.text(mx-px, my-py, outflow, ha='center', va='center', fontsize=3.5,
                color=TMID, style='italic', zorder=5,
                bbox=dict(fc=WHITE, ec='none', alpha=0.8, pad=0.3, boxstyle='round,pad=0.1'))

    plt.tight_layout(pad=0.1)
    savefig('fig_5_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 7.1 — ER Diagram
# Spec: 2600×1900 px, DEEP headers, LIGHT body, AMBER PK, TEAL FK arrows
# ══════════════════════════════════════════════════════════════════════════════
def fig_7_1():
    fig, ax = plt.subplots(figsize=FS['fig_7_1'], facecolor=LGRAY)
    ax.set_xlim(0, 26)
    ax.set_ylim(0, 19)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 17.7, 26, 1.0,
              'Entity-Relationship Diagram  —  Noversa AI Database Schema  (8 Tables)', fs=6.5)

    # 5-row layout (spec order): users / conversations+files /
    # messages+jobs / latex_documents+goals / tasks
    EW, EH, HDR = 5.4, 3.0, 0.55

    P = {
        'users':           (10.3, 14.0),   # row 1 top, centred
        'conversations':   (2.0,  10.5),   # row 2 left
        'files':           (18.6, 10.5),   # row 2 right
        'messages':        (2.0,   7.0),   # row 3 left
        'jobs':            (18.6,  7.0),   # row 3 right
        'latex_documents': (2.0,   3.5),   # row 4 left
        'goals':           (18.6,  3.5),   # row 4 right
        'tasks':           (10.3,  0.5),   # row 5 bottom, centred
    }
    entity_defs = {
        'users':           ('users',  '★  id : serial  PK',
                            ['email : varchar  UNIQUE NOT NULL',
                             'password_hash : varchar  NOT NULL',
                             'name : varchar  NOT NULL',
                             'role : varchar  DEFAULT user',
                             'created_at : timestamp']),
        'conversations':   ('conversations', '★  id : serial  PK',
                            ['user_id : int  FK → users',
                             'title : varchar  NOT NULL',
                             'created_at : timestamp',
                             'updated_at : timestamp']),
        'latex_documents': ('latex_documents', '★  id : serial  PK',
                            ['user_id : int  FK → users',
                             'title : varchar  NOT NULL',
                             'content : text',
                             'yjs_state : text  (Base64)',
                             'created_at : timestamp']),
        'files':           ('files', '★  id : serial  PK',
                            ['user_id : int  FK → users',
                             'original_name : varchar',
                             'stored_name : varchar  UNIQUE',
                             'mime_type : varchar',
                             'size_bytes : integer']),
        'messages':        ('messages', '★  id : serial  PK',
                            ['conversation_id : int  FK',
                             'role : varchar  NOT NULL',
                             'content : text  NOT NULL',
                             'created_at : timestamp']),
        'jobs':            ('jobs', '★  id : serial  PK',
                            ['user_id : int  FK → users',
                             'tool_id : varchar  NOT NULL',
                             'status : varchar  DEFAULT queued',
                             'input_file_id : int  FK → files',
                             'output_file_id : int  FK  nullable',
                             'parameters : jsonb']),
        'goals':           ('goals', '★  id : serial  PK',
                            ['user_id : int  FK → users',
                             'title : varchar  NOT NULL',
                             'granularity : varchar',
                             'created_at : timestamp']),
        'tasks':           ('tasks', '★  id : serial  PK',
                            ['user_id : int  FK → users',
                             'goal_id : int  FK → goals',
                             'label : varchar  NOT NULL',
                             'status : varchar  DEFAULT pending',
                             'due_date : timestamp  nullable']),
    }

    def draw_entity(ename):
        x, y = P[ename]
        _, pk, attrs = entity_defs[ename]
        all_lines = [pk] + attrs
        bh = EH - HDR
        lh = bh / (len(all_lines) + 0.5)
        ax.add_patch(FancyBboxPatch((x, y+bh), EW, HDR,
                                    boxstyle="round,pad=0.01",
                                    fc=DEEP, ec=DEEP, lw=1.0, zorder=2))
        disp = 'latex_docs' if ename == 'latex_documents' else ename
        ax.text(x+EW/2, y+bh+HDR/2, disp,
                ha='center', va='center', fontsize=5.2, fontweight='bold',
                color=WHITE, zorder=3)
        ax.add_patch(FancyBboxPatch((x, y), EW, bh,
                                    boxstyle="round,pad=0.01",
                                    fc=LIGHT, ec=DEEP, lw=1.0, zorder=2))
        for i, line in enumerate(all_lines):
            yp = y + bh - (i+1)*lh
            col = AMBER if i == 0 else TDARK
            fw = 'bold' if i == 0 else 'normal'
            fs = 3.8 if len(line) > 26 else 4.2
            ax.text(x+0.15, yp, line, ha='left', va='center',
                    fontsize=fs, color=col, fontweight=fw, zorder=3)

    for e in P:
        draw_entity(e)

    def top(e, f=0.5):    x,y=P[e]; return (x+f*EW, y+EH)
    def bot(e, f=0.5):    x,y=P[e]; return (x+f*EW, y)
    def lft(e, f=0.5):    x,y=P[e]; return (x, y+f*EH)
    def rgt(e, f=0.5):    x,y=P[e]; return (x+EW, y+f*EH)

    def fkarr(pts, label=''):
        polyarr(ax, pts, color=TEAL, lw=1.0, label=label, fs=4.0, hw=0.07, hl=0.10)

    # FK connections – TEAL arrows routed for 5-row layout
    # conversations → users
    fkarr([top('conversations', 0.5),
           (P['conversations'][0]+EW*0.5, 14.3),
           (P['users'][0]+EW*0.2, 14.3), bot('users', 0.2)], ' N:1 ')
    # files → users
    fkarr([top('files', 0.5),
           (P['files'][0]+EW*0.5, 14.3),
           (P['users'][0]+EW*0.8, 14.3), bot('users', 0.8)], ' N:1 ')
    # latex_documents → users (route left side)
    fkarr([lft('latex_documents', 0.8),
           (1.0, P['latex_documents'][1]+EH*0.8),
           (1.0, P['users'][1]+EH*0.5), lft('users', 0.5)], ' N:1 ')
    # goals → users (route right side)
    fkarr([rgt('goals', 0.8),
           (25.0, P['goals'][1]+EH*0.8),
           (25.0, P['users'][1]+EH*0.5), rgt('users', 0.5)], ' N:1 ')
    # messages → conversations (direct vertical)
    fkarr([top('messages', 0.5), bot('conversations', 0.5)], ' N:1 ')
    # jobs → users (route via right edge)
    fkarr([rgt('jobs', 0.8),
           (25.0, P['jobs'][1]+EH*0.8),
           (25.0, P['users'][1]+EH*0.8), rgt('users', 0.8)], ' N:1 ')
    # jobs → files (input/output – direct vertical, same column)
    fkarr([top('jobs', 0.35), bot('files', 0.35)], ' input 1:1 ')
    fkarr([top('jobs', 0.65), bot('files', 0.65)], ' out 0..1:1 ')
    # tasks → users (route up the centre)
    fkarr([top('tasks', 0.4),
           (P['tasks'][0]+EW*0.4, 14.2), bot('users', 0.4)], ' N:1 ')
    # tasks → goals (direct diagonal)
    fkarr([rgt('tasks', 0.5), lft('goals', 0.5)], ' N:1 ')

    # Legend
    lx, ly = 0.2, 0.2
    ax.add_patch(FancyBboxPatch((lx, ly), 6.0, 0.7,
                                boxstyle="round,pad=0.04", fc=WHITE, ec=BORDER, lw=0.8, zorder=4))
    ax.text(lx+0.15, ly+0.52, 'Legend:', fontsize=4.2, fontweight='bold', color=TDARK, zorder=5)
    ax.text(lx+0.15, ly+0.25, '★ = Primary Key', fontsize=4.0, color=AMBER, fontweight='bold', zorder=5)
    ax.annotate('', xy=(lx+4.0, ly+0.25), xytext=(lx+3.2, ly+0.25),
                arrowprops=dict(arrowstyle='->', color=TEAL, lw=1.0), zorder=5)
    ax.text(lx+4.1, ly+0.25, '= FK relationship', fontsize=4.0, color=TEAL, zorder=5)

    plt.tight_layout(pad=0.1)
    savefig('fig_7_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 10.1 — DFD Context Diagram (Level 0)
# Spec: 1950×1300 px, external entities=DEEP_BLUE, process=STEEL, arrows=TEAL
# ══════════════════════════════════════════════════════════════════════════════
def fig_10_1():
    fig, ax = plt.subplots(figsize=FS['fig_10_1'], facecolor=LGRAY)
    ax.set_xlim(0, 13)
    ax.set_ylim(0, 8.67)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 7.9, 13, 0.57,
              'DFD Context Diagram (Level 0)  —  Noversa AI System', fs=5.8)

    # Central process: STEEL_BLUE rounded rectangle
    rbox(ax, 4.5, 3.2, 4.0, 2.0, STEEL, label='Process 0:\nNoversa AI System',
         fs=5.5, tc=WHITE, lw=1.5, pad=0.05)

    # External entities: DEEP_BLUE rectangles (spec: "Four DEEP_BLUE external entity rectangles")
    ext_entities = [
        (0.3, 4.0, 2.8, 1.5, 'User /\nBrowser Client'),
        (9.9, 4.0, 2.8, 1.5, 'OpenAI API\n(GPT-4o)'),
        (0.3, 1.2, 2.8, 1.5, 'Local File System\n(uploads/)'),
        (9.9, 1.2, 2.8, 1.5, 'PostgreSQL\nDatabase'),
    ]
    for ex, ey, ew, eh, label in ext_entities:
        rbox(ax, ex, ey, ew, eh, DEEP, label=label, fs=4.8, tc=WHITE, lw=1.5, pad=0.04)

    PX, PY, PW, PH = 4.5, 3.2, 4.0, 2.0

    # All arrows: TEAL_GREEN (spec: "TEAL_GREEN labeled arrows with arrowheads")
    # User ↔ Process
    arr(ax, 3.1, 4.95, PX, 4.65, color=TEAL, lw=1.2,
        label='Chat messages /\nFile uploads', loff=(0, 0.28), fs=3.8)
    arr(ax, PX, 4.35, 3.1, 4.5, color=TEAL, lw=1.2,
        label='SSE events /\nDownload URLs', loff=(0, -0.28), fs=3.8)

    # OpenAI ↔ Process
    arr(ax, PX+PW, 4.65, 9.9, 4.95, color=TEAL, lw=1.2,
        label='GPT-4o prompts', loff=(0, 0.28), fs=3.8)
    arr(ax, 9.9, 4.45, PX+PW, 4.35, color=TEAL, lw=1.2,
        label='Completions /\nAudio MP3', loff=(0, -0.28), fs=3.8)

    # File System ↔ Process
    arr(ax, 3.1, 2.0, PX+0.6, PY, color=TEAL, lw=1.2,
        label='File data\nfor download', loff=(-0.5, 0.2), fs=3.8)
    arr(ax, PX+0.4, PY, 3.1, 1.8, color=TEAL, lw=1.2,
        label='Processed\nPDF files', loff=(0.5, -0.2), fs=3.8)

    # PostgreSQL ↔ Process
    arr(ax, PX+PW, PY+0.35, 9.9, 2.05, color=TEAL, lw=1.2,
        label='DB reads /\nwrites', loff=(0.3, 0.25), fs=3.8)
    arr(ax, 9.9, 1.85, PX+PW, PY+0.15, color=TEAL, lw=1.2,
        label='Users · Files · Jobs\nConversations', loff=(0.5, -0.28), fs=3.8)

    plt.tight_layout(pad=0.1)
    savefig('fig_10_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 10.2 — DFD Level 0: System Processes
# Spec: 2800×1900, processes=STEEL, data-stores=LIGHT+DEEP, arrows=TEAL
# ══════════════════════════════════════════════════════════════════════════════
def fig_10_2():
    fig, ax = plt.subplots(figsize=FS['fig_10_2'], facecolor=LGRAY)
    ax.set_xlim(0, 28)
    ax.set_ylim(0, 19)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 17.8, 28, 0.9,
              'DFD Level 0  —  System Processes and Data Stores', fs=6.5)

    # External entities: DEEP_BLUE
    rbox(ax, 0.3, 13.5, 3.0, 1.4, DEEP, label='User /\nBrowser', fs=5.0, tc=WHITE)
    rbox(ax, 0.3, 11.5, 3.0, 1.4, DEEP, label='OpenAI API', fs=5.0, tc=WHITE)

    # ALL five processes: STEEL_BLUE (spec: "Five process rounded rectangles (STEEL_BLUE)")
    PW, PH = 5.5, 2.6
    procs = [
        (6.0,  14.0, 'P1.0\nAuth Management',     STEEL),
        (6.0,  10.5, 'P2.0\nFile Management',      STEEL),
        (6.0,   7.0, 'P3.0\nPDF Processing',       STEEL),
        (14.0, 10.5, 'P4.0\nLaTeX Collaboration',  STEEL),
        (14.0,  7.0, 'P5.0\nCalmFlow Support',     STEEL),
    ]
    for px, py, plabel, pc in procs:
        rbox(ax, px, py, PW, PH, pc, label=plabel, fs=5.0, tc=WHITE, lw=1.5, pad=0.04)

    # Data stores D1-D6: LIGHT_BLUE fill + DEEP_BLUE border (spec correct)
    stores = [
        (21.5, 15.2, 4.5, 1.2, 'D1  Users\n(id · email · name · role)'),
        (21.5, 13.4, 4.5, 1.2, 'D2  Files\n(id · userId · path · MIME)'),
        (21.5, 11.6, 4.5, 1.2, 'D3  Jobs\n(id · toolId · status)'),
        (21.5,  9.8, 4.5, 1.2, 'D4  Conversations\n(id · userId · messages)'),
        (21.5,  8.0, 4.5, 1.2, 'D5  LaTeX Docs\n(id · title · yjs_state)'),
        (21.5,  6.2, 4.5, 1.2, 'D6  Sessions + Tasks\n(CalmFlow state)'),
    ]
    for sx, sy, sw, sh, slabel in stores:
        dstore(ax, sx, sy, sw, sh, slabel, fs=4.2)

    def pmid(i): return (procs[i][0]+PW/2, procs[i][1]+PH/2)
    def ptop(i, f=0.5): return (procs[i][0]+f*PW, procs[i][1]+PH)
    def pbot(i, f=0.5): return (procs[i][0]+f*PW, procs[i][1])
    def prgt(i, f=0.5): return (procs[i][0]+PW, procs[i][1]+f*PH)
    def slft(i, f=0.5): return (stores[i][0], stores[i][1]+f*stores[i][3])

    # ALL arrows: TEAL_GREEN (spec: "All arrows TEAL_GREEN")
    arr(ax, 3.3, 14.2, 6.0, 14.8, color=TEAL, lw=1.2, label='Login/Register', loff=(0,0.28), fs=3.8)
    arr(ax, 6.0, 14.4, 3.3, 14.0, color=TEAL, lw=1.2, label='Session cookie', loff=(0,-0.28), fs=3.8)
    arr(ax, 3.3, 12.2, 6.0, 11.8, color=TEAL, lw=1.2, label='File upload', loff=(0,0.28), fs=3.8)
    arr(ax, 3.3, 13.2, 6.0, 9.5, color=TEAL, lw=1.2, label='NL request', loff=(-0.4,0), fs=3.8)
    arr(ax, 3.3, 12.0, procs[2][0]+PW*0.5, procs[2][1]+PH, color=TEAL, lw=1.2,
        label='GPT-4o\ncompletions', loff=(0.8,0.28), fs=3.8)
    arr(ax, 3.3, 11.7, procs[3][0], procs[3][1]+PH*0.8, color=TEAL, lw=1.2, fs=3.8)
    arr(ax, 3.3, 11.4, procs[4][0], procs[4][1]+PH*0.5, color=TEAL, lw=1.2, fs=3.8)

    polyarr(ax, [prgt(0), (21.5, stores[0][1]+stores[0][3]/2)], color=TEAL, lw=1.2,
            label=' R/W ', fs=3.8)
    polyarr(ax, [prgt(1), (21.5, stores[1][1]+stores[1][3]/2)], color=TEAL, lw=1.2,
            label=' INSERT ', fs=3.8)
    polyarr(ax, [prgt(2), (21.5, stores[2][1]+stores[2][3]/2)], color=TEAL, lw=1.2,
            label=' JOB STATUS ', fs=3.8)
    polyarr(ax, [(procs[2][0]+PW*0.7, procs[2][1]+PH), (procs[2][0]+PW*0.7, 14.2),
                 (21.5, stores[3][1]+stores[3][3]/2)], color=TEAL, lw=1.2, label=' MSGS ', fs=3.8)
    polyarr(ax, [prgt(3), (21.5, stores[4][1]+stores[4][3]/2)], color=TEAL, lw=1.2,
            label=' YJS STATE ', fs=3.8)
    polyarr(ax, [prgt(4), (21.5, stores[5][1]+stores[5][3]/2)], color=TEAL, lw=1.2,
            label=' GOALS/TASKS ', fs=3.8)
    arr(ax, procs[1][0]+PW/2, procs[1][1], procs[2][0]+PW/2, procs[2][1]+PH,
        color=TEAL, lw=1.2, label='fileId', fs=3.8)

    plt.tight_layout(pad=0.1)
    savefig('fig_10_2')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 10.3 — DFD Level 1: PDF Processing
# Spec: 2600×1500, ALL sub-procs=STEEL_BLUE, data stores=LIGHT+DEEP, arrows=TEAL
# ══════════════════════════════════════════════════════════════════════════════
def fig_10_3():
    fig, ax = plt.subplots(figsize=FS['fig_10_3'], facecolor=LGRAY)
    ax.set_xlim(0, 26)
    ax.set_ylim(0, 15)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 13.8, 26, 0.9,
              'DFD Level 1  —  PDF Processing  (Process 3.0 Decomposition)', fs=6.0)

    PW, PH = 5.2, 2.3
    # ALL sub-processes: STEEL_BLUE (spec: "Six sub-processes (3.1–3.6) in STEEL_BLUE rounded rectangles")
    sub_procs = [
        (1.0,  10.8, '3.1\nReceive Request',  STEEL),
        (8.0,  10.8, '3.2\nDetect Intent',    STEEL),
        (15.0, 10.8, '3.3\nPrompt for File',  STEEL),
        (1.0,   6.0, '3.4\nExecute Tool',     STEEL),
        (8.0,   6.0, '3.5\nStore Output',     STEEL),
        (15.0,  6.0, '3.6\nReturn Result',    STEEL),
    ]
    for px, py, lbl, col in sub_procs:
        rbox(ax, px, py, PW, PH, col, label=lbl, fs=5.0, tc=WHITE, lw=1.5, pad=0.04)

    # External entity: DEEP
    rbox(ax, 0.3, 1.0, 3.0, 1.4, DEEP, label='User /\nBrowser', fs=5.0, tc=WHITE)

    # Data stores: LIGHT + DEEP border
    dstore(ax, 20.5, 10.8, 5.0, 1.2, 'D2  Files Store\n(id · path · MIME)', fs=4.2)
    dstore(ax, 20.5,  6.0, 5.0, 1.2, 'D3  Jobs Store\n(id · toolId · status)', fs=4.2)

    def pc(i, side, f=0.5):
        px, py = sub_procs[i][0], sub_procs[i][1]
        if side == 't': return (px+f*PW, py+PH)
        if side == 'b': return (px+f*PW, py)
        if side == 'l': return (px, py+f*PH)
        if side == 'r': return (px+PW, py+f*PH)

    # ALL arrows: TEAL_GREEN (spec: "Arrows TEAL_GREEN, labeled")
    arr(ax, 3.3, 1.7, *pc(0,'b',0.5), color=TEAL, lw=1.2,
        label='SSE connection +\nchat message', loff=(0.8, 0), fs=3.8)
    arr(ax, *pc(0,'r'), *pc(1,'l'), color=TEAL, lw=1.2, label='user message', loff=(0,0.35), fs=3.8)
    arr(ax, *pc(1,'r'), *pc(2,'l'), color=TEAL, lw=1.2, label='tool_id +\nparams', loff=(0,0.35), fs=3.8)
    polyarr(ax, [pc(1,'b',0.5), (sub_procs[1][0]+PW/2, 8.2),
                 (sub_procs[3][0]+PW/2, 8.2), pc(3,'t',0.5)],
            color=TEAL, lw=1.2, label='  [TOOL_READY]  ', fs=3.8)
    polyarr(ax, [pc(2,'b',0.3), (sub_procs[2][0]+PW*0.3, 7.5),
                 (sub_procs[3][0]+PW*0.8, 7.5), pc(3,'t',0.8)],
            color=TEAL, lw=1.2, label='  fileId  ', fs=3.8)
    arr(ax, *pc(3,'r'), *pc(4,'l'), color=TEAL, lw=1.2, label='output file\nbytes', loff=(0,0.35), fs=3.8)
    arr(ax, *pc(4,'r'), *pc(5,'l'), color=TEAL, lw=1.2, label='outputFileId\n+ status', loff=(0,0.35), fs=3.8)
    polyarr(ax, [pc(5,'b',0.3), (sub_procs[5][0]+PW*0.3, 4.0),
                 (1.8, 4.0), (1.8, 2.4)],
            color=TEAL, lw=1.2, label='  SSE download URL  ', fs=3.8)
    arr(ax, *pc(4,'t', 0.7), 20.5, 11.1, color=TEAL, lw=1.2, label='INSERT\nfile record', loff=(0.8,0.3), fs=3.8)
    arr(ax, *pc(4,'r', 0.3), 20.5, 6.4, color=TEAL, lw=1.2, label='UPDATE\njob status', loff=(0.8,0), fs=3.8)

    plt.tight_layout(pad=0.1)
    savefig('fig_10_3')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 10.4 — DFD Level 1: Noversa CalmFlow
# Spec: 2600×1500, ALL sub-procs=STEEL_BLUE, arrows=TEAL
# ══════════════════════════════════════════════════════════════════════════════
def fig_10_4():
    fig, ax = plt.subplots(figsize=FS['fig_10_4'], facecolor=LGRAY)
    ax.set_xlim(0, 26)
    ax.set_ylim(0, 15)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 13.8, 26, 0.9,
              'DFD Level 1  —  Noversa CalmFlow  (Process 5.0 Decomposition)', fs=6.0)

    PW, PH = 5.2, 2.3
    # ALL sub-processes: STEEL_BLUE (spec: "Six sub-processes (5.1–5.6) in STEEL_BLUE")
    sub_procs = [
        (1.0,  10.8, '5.1\nPebble AI Chat',       STEEL),
        (8.0,  10.8, '5.2\nParse ###ACTIONS',      STEEL),
        (15.0, 10.8, '5.3\nGoal Decomposition',    STEEL),
        (1.0,   6.0, '5.4\nDocument Analysis',     STEEL),
        (8.0,   6.0, '5.5\nTTS Read Aloud',        STEEL),
        (15.0,  6.0, '5.6\nFocus Timer',           STEEL),
    ]
    for px, py, lbl, col in sub_procs:
        rbox(ax, px, py, PW, PH, col, label=lbl, fs=5.0, tc=WHITE, lw=1.5, pad=0.04)

    # External entities: DEEP_BLUE
    rbox(ax, 0.3, 1.0, 3.0, 1.4, DEEP, label='User /\nBrowser', fs=5.0, tc=WHITE)
    rbox(ax, 22.5, 9.5, 3.0, 1.4, DEEP, label='OpenAI API\n(GPT-4o)', fs=4.8, tc=WHITE)

    # Data stores: LIGHT + DEEP
    dstore(ax, 20.5, 10.8, 4.8, 1.2, 'D5  Goals / Tasks\n(id · label · status)', fs=4.2)
    dstore(ax, 20.5,  6.0, 4.8, 1.2, 'D6  Sessions\n(CalmFlow state)', fs=4.2)

    def pc(i, side, f=0.5):
        px, py = sub_procs[i][0], sub_procs[i][1]
        if side == 't': return (px+f*PW, py+PH)
        if side == 'b': return (px+f*PW, py)
        if side == 'l': return (px, py+f*PH)
        if side == 'r': return (px+PW, py+f*PH)

    # ALL arrows: TEAL_GREEN (spec: "Arrows TEAL_GREEN, labeled")
    arr(ax, 3.3, 1.7, *pc(0,'b',0.5), color=TEAL, lw=1.2,
        label='POST /api/chat\nmessage', loff=(0.8,0), fs=3.8)
    polyarr(ax, [pc(0,'b',0.3), (sub_procs[0][0]+PW*0.3, 4.0),
                 (1.5, 4.0), (1.5, 2.4)],
            color=TEAL, lw=1.2, label='  SSE token stream  ', fs=3.8)
    arr(ax, *pc(0,'r'), *pc(1,'l'), color=TEAL, lw=1.2, label='raw AI\nresponse', loff=(0,0.35), fs=3.8)
    arr(ax, *pc(1,'r'), *pc(2,'l'), color=TEAL, lw=1.2, label='###ACTIONS\n→ goals', loff=(0,0.35), fs=3.8)
    polyarr(ax, [pc(1,'b',0.5), (sub_procs[1][0]+PW/2, 7.5),
                 (sub_procs[4][0]+PW/2, 7.5), pc(4,'t',0.5)],
            color=TEAL, lw=1.2, label='  TTS trigger  ', fs=3.8)
    polyarr(ax, [pc(1,'b',0.7), (sub_procs[1][0]+PW*0.7, 8.0),
                 (sub_procs[5][0]+PW*0.3, 8.0), pc(5,'t',0.3)],
            color=TEAL, lw=1.2, label='  timer trigger  ', fs=3.8)
    arr(ax, *pc(0,'r',0.8), 22.5, 10.5, color=TEAL, lw=1.2, label='GPT-4o\nprompt', loff=(0.4,0.3), fs=3.8)
    arr(ax, 22.5, 10.2, *pc(0,'r',0.6), color=TEAL, lw=1.2, label='completion', loff=(-0.6,-0.3), fs=3.8)
    arr(ax, 3.3, 1.3, *pc(3,'b',0.5), color=TEAL, lw=1.2, label='PDF /\nDOCX upload', loff=(1.2,0), fs=3.8)
    arr(ax, *pc(2,'r'), 20.5, 11.1, color=TEAL, lw=1.2, label='INSERT\ntasks', loff=(0.5,0.3), fs=3.8)
    arr(ax, *pc(5,'r'), 20.5, 6.4, color=TEAL, lw=1.2, label='session\nstate', loff=(0.5,0), fs=3.8)

    plt.tight_layout(pad=0.1)
    savefig('fig_10_4')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 11.3 — Activity Diagram: LaTeX Real-Time Collaboration
# Spec: 1950×2400 px, action nodes=LIGHT_BLUE fill + STEEL border, decisions=PURPLE
# ══════════════════════════════════════════════════════════════════════════════
def fig_11_3():
    fig, ax = plt.subplots(figsize=FS['fig_11_3'], facecolor=LGRAY)
    ax.set_xlim(0, 13)
    ax.set_ylim(0, 24)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 22.7, 13, 0.9,
              'Activity Diagram: LaTeX Real-Time Collaboration', fs=6.0)

    rows = {
        'start':        22.0,
        'fork':         20.5,
        'ua1': 19.0, 'ub1': 19.0,
        'ua2': 17.3, 'ub2': 17.3,
        'ua3': 15.6, 'ub3': 15.6,
        'ua4': 13.9, 'ub4': 13.9,
        'join':         12.6,
        'broadcast':    11.2,
        'debounce_q':    9.8,
        'persist':       8.4,
        'smartapply_q':  7.0,
        'append':  5.6, 'replace': 5.6,
        'katex':         4.2,
        'end':           2.8,
    }
    LC, RC, MC = 3.5, 9.5, 6.5
    AW, AH = 4.2, 1.1
    DW, DH = 1.6, 1.6

    # action node helper: LIGHT fill + STEEL border + TDARK text (spec requirement)
    def act(cx, cy, label, col=LIGHT, ec=STEEL, tc=TDARK, fs=4.5):
        ax.add_patch(FancyBboxPatch((cx-AW/2, cy-AH/2), AW, AH,
                                    boxstyle="round,pad=0.02",
                                    fc=col, ec=ec, lw=1.2, zorder=2))
        ax.text(cx, cy, label, ha='center', va='center', fontsize=fs,
                color=tc, fontweight='bold', zorder=3, multialignment='center')

    def diamond(cx, cy, label):
        pts = [(cx, cy+DH/2), (cx+DW/2, cy), (cx, cy-DH/2), (cx-DW/2, cy)]
        ax.add_patch(plt.Polygon(pts, fc=PURPLE, ec=DEEP, lw=1.2, zorder=2))
        ax.text(cx, cy, label, ha='center', va='center', fontsize=4.0,
                fontweight='bold', color=WHITE, zorder=3, multialignment='center')

    def circle_node(cx, cy, r, is_end=False):
        if is_end:
            ax.add_patch(plt.Circle((cx, cy), r*1.6, fc=DEEP, ec=DEEP, lw=1.5, zorder=3))
            ax.add_patch(plt.Circle((cx, cy), r*0.95, fc=WHITE, ec=WHITE, lw=0.5, zorder=4))
        ax.add_patch(plt.Circle((cx, cy), r, fc=DEEP, ec=DEEP, lw=1.5, zorder=5))

    def hbar(y, label=''):
        ax.add_patch(plt.Rectangle((1.0, y-0.09), 11.0, 0.18,
                                    fc=TEAL, ec=TEAL, lw=0, zorder=3))
        if label:
            ax.text(0.8, y, label, ha='right', va='center', fontsize=4.0,
                    color=TEAL, fontweight='bold')

    def vline(x1, y1, y2): ax.plot([x1, x1], [y1, y2], color=TDARK, lw=1.0, zorder=2)
    def hline(x1, x2, y):  ax.plot([x1, x2], [y, y],   color=TDARK, lw=1.0, zorder=2)

    # Lane backgrounds
    ax.add_patch(plt.Rectangle((0.8, 4.0), 5.0, rows['fork']-4.0,
                                fc='#e0e7ff', ec='none', alpha=0.35, zorder=0))
    ax.add_patch(plt.Rectangle((7.2, 4.0), 5.0, rows['fork']-4.0,
                                fc='#d1fae5', ec='none', alpha=0.35, zorder=0))
    ax.text(3.3, rows['fork']+0.15, 'User A — Edit Lane', ha='center', va='bottom',
            fontsize=4.5, color=STEEL, fontweight='bold')
    ax.text(9.7, rows['fork']+0.15, 'User B — Edit Lane', ha='center', va='bottom',
            fontsize=4.5, color=TEAL, fontweight='bold')

    # Start
    circle_node(MC, rows['start'], 0.22)
    vline(MC, rows['start']-0.22, rows['fork']+0.1)

    # Fork
    hbar(rows['fork'], 'FORK')

    # Parallel actions (LIGHT fill, STEEL border - per spec)
    a_acts = [
        (rows['ua1'], 'Update local Y.Doc'),
        (rows['ua2'], 'Apply Yjs CRDT delta'),
        (rows['ua3'], 'Encode Y.Doc update'),
        (rows['ua4'], 'Send via y-websocket'),
    ]
    b_acts = [
        (rows['ub1'], 'Update local Y.Doc'),
        (rows['ub2'], 'Receive CRDT update'),
        (rows['ub3'], 'Merge Y.Doc (YATA)'),
        (rows['ub4'], 'Render KaTeX preview'),
    ]
    prev_a = rows['fork']-0.09
    prev_b = rows['fork']-0.09
    for (ay, al), (by, bl) in zip(a_acts, b_acts):
        act(LC, ay, al)  # LIGHT fill, STEEL border per spec
        act(RC, by, bl)
        vline(LC, prev_a, ay+AH/2)
        vline(RC, prev_b, by+AH/2)
        prev_a = ay-AH/2
        prev_b = by-AH/2

    # Join
    vline(LC, prev_a, rows['join']+0.09)
    vline(RC, prev_b, rows['join']+0.09)
    hbar(rows['join'], 'JOIN')
    ax.text(MC, rows['join']-0.35, 'CRDT convergence: both Y.Doc instances are identical',
            ha='center', va='top', fontsize=3.5, color=TEAL, style='italic')

    # Sequential flow
    vline(MC, rows['join']-0.09, rows['broadcast']+AH/2)
    act(MC, rows['broadcast'], 'y-websocket broadcast\nto all connected clients')  # LIGHT/STEEL

    vline(MC, rows['broadcast']-AH/2, rows['debounce_q']+DH/2)
    diamond(MC, rows['debounce_q'], 'Debounce\n2s fired?')

    # Yes → persist (right branch)
    hline(MC+DW/2, MC+2.5, rows['debounce_q'])
    vline(MC+2.5, rows['debounce_q'], rows['persist']+AH/2)
    ax.text(MC+1.0, rows['debounce_q']+0.18, 'Yes', fontsize=4.0, color=DEEP, fontweight='bold')

    act(MC+2.5, rows['persist'], 'PostgreSQL binary\nstate persist (UPSERT)')

    # No → loop back (left)
    ax.plot([MC-DW/2, MC-2.0, MC-2.0, MC-AW/2],
            [rows['debounce_q'], rows['debounce_q'], rows['broadcast'], rows['broadcast']],
            color=BORDER, lw=0.8, ls='--', zorder=2)
    ax.text(MC-1.1, rows['debounce_q']+0.18, 'No', fontsize=4.0, color=TMID)

    ax.plot([MC+2.5, MC+2.5, MC+DW/2],
            [rows['persist']-AH/2, rows['smartapply_q'], rows['smartapply_q']],
            color=TDARK, lw=1.0, zorder=2)
    vline(MC, rows['debounce_q']-DH/2, rows['smartapply_q']+DH/2)
    diamond(MC, rows['smartapply_q'], 'Smart\nApply?')

    # Append (left)
    hline(MC-DW/2, MC-2.8, rows['smartapply_q'])
    vline(MC-2.8, rows['smartapply_q'], rows['append']+AH/2)
    ax.text(MC-1.6, rows['smartapply_q']+0.18, 'Append', fontsize=4.0, color=DEEP, fontweight='bold')
    act(MC-2.8, rows['append'], 'Append to\ndocument')

    # Replace (right)
    hline(MC+DW/2, MC+2.8, rows['smartapply_q'])
    vline(MC+2.8, rows['smartapply_q'], rows['replace']+AH/2)
    ax.text(MC+1.2, rows['smartapply_q']+0.18, 'Replace', fontsize=4.0, color=DEEP, fontweight='bold')
    act(MC+2.8, rows['replace'], 'Replace\ndocument')

    # Merge to KaTeX
    ax.plot([MC-2.8, MC-2.8, MC], [rows['append']-AH/2, rows['katex'], rows['katex']],
            color=TDARK, lw=1.0, zorder=2)
    ax.plot([MC+2.8, MC+2.8, MC], [rows['replace']-AH/2, rows['katex'], rows['katex']],
            color=TDARK, lw=1.0, zorder=2)

    act(MC, rows['katex'], 'KaTeX preview\nre-render')
    vline(MC, rows['katex']-AH/2, rows['end']+0.3)
    circle_node(MC, rows['end'], 0.22, is_end=True)

    plt.tight_layout(pad=0.1)
    savefig('fig_11_3')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 12.1 — Use Case: Noversa Chat (UC-01 to UC-10)
# Spec: 2800×1900, LIGHT ellipses, STEEL borders, «include»=PURPLE dashed
# ══════════════════════════════════════════════════════════════════════════════
def fig_12_1():
    fig, ax = plt.subplots(figsize=FS['fig_12_1'], facecolor=LGRAY)
    ax.set_xlim(0, 22)
    ax.set_ylim(0, 15)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 13.8, 22, 0.9,
              'Use Case Diagram  —  Noversa Chat Module  (UC-01 to UC-10)', fs=6.0)

    ax.add_patch(plt.Rectangle((3.5, 1.0), 15.0, 12.5,
                                fc='none', ec=DEEP, lw=1.5, ls='--', zorder=1))
    ax.text(11.0, 13.3, '«system»  Noversa Chat', ha='center', va='center',
            fontsize=5.0, color=DEEP, fontweight='bold', style='italic')

    UCS = [
        ('UC-01', 5.5, 12.0, 'UC-01\nUpload PDF File'),
        ('UC-02', 5.5, 10.0, 'UC-02\nSend AI Chat Request'),
        ('UC-03', 5.5,  8.0, 'UC-03\nCompress PDF'),
        ('UC-04', 5.5,  6.0, 'UC-04\nMerge PDFs'),
        ('UC-05', 5.5,  4.0, 'UC-05\nSplit PDF'),
        ('UC-06', 14.5, 12.0, 'UC-06\nExtract Pages'),
        ('UC-07', 14.5, 10.0, 'UC-07\nOCR PDF (Arabic/EN)'),
        ('UC-08', 14.5,  8.0, 'UC-08\nConvert Format\n(DOCX/PPTX)'),
        ('UC-09', 14.5,  6.0, 'UC-09\nDownload Processed File'),
        ('UC-10', 14.5,  4.0, 'UC-10\nView Job History'),
    ]
    uc_pos = {}
    for uid, cx, cy, lbl in UCS:
        uce(ax, cx, cy, 2.6, 0.7, lbl, fs=4.5)
        uc_pos[uid] = (cx, cy)

    actor(ax, 1.5, 8.5, sc=1.0, label='User', fs=5.0)
    actor(ax, 19.5, 11.0, sc=0.9, label='AI Engine\n(GPT-4o)', fs=4.5)
    actor(ax, 19.5,  5.5, sc=0.9, label='PDF Worker\n(pdf-lib)', fs=4.5)

    user_bot = 8.5 - 0.13 - 0.35 - 0.28

    for uid in ['UC-01','UC-02','UC-03','UC-04','UC-05','UC-06','UC-07','UC-08','UC-09','UC-10']:
        cx, cy = uc_pos[uid]
        ax.plot([1.5, cx-2.6], [user_bot, cy], color=TMID, lw=0.8, zorder=1)

    ax.plot([19.5, uc_pos['UC-02'][0]+2.6], [11.0, uc_pos['UC-02'][1]], color=TMID, lw=0.8)
    for uid in ['UC-03','UC-04','UC-05','UC-06','UC-07','UC-08','UC-09']:
        cx, cy = uc_pos[uid]
        ax.plot([19.5, cx+2.6], [5.5, cy], color=TMID, lw=0.8)

    # «include» arrows: PURPLE dashed (spec requirement)
    for uid in ['UC-03','UC-04','UC-05','UC-06','UC-07','UC-08']:
        x1, y1 = uc_pos[uid]
        x2, y2 = uc_pos['UC-02']
        arr(ax, x1, y1, x2, y2, color=PURPLE, lw=1.0, dashed=True, hw=0.06, hl=0.08)
    ax.text(10.0, 8.8, '«include»', ha='center', va='center', fontsize=4.5,
            color=PURPLE, fontweight='bold', style='italic', zorder=5,
            bbox=dict(fc=WHITE, ec=PURPLE, alpha=0.95, lw=0.8, boxstyle='round,pad=0.2'))

    plt.tight_layout(pad=0.1)
    savefig('fig_12_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 12.2 — Use Case: Noversa LaTeX (UC-11 to UC-18)
# Spec: 2800×1700, «include»=PURPLE dashed
# ══════════════════════════════════════════════════════════════════════════════
def fig_12_2():
    fig, ax = plt.subplots(figsize=FS['fig_12_2'], facecolor=LGRAY)
    ax.set_xlim(0, 22)
    ax.set_ylim(0, 14)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 12.8, 22, 0.9,
              'Use Case Diagram  —  Noversa LaTeX Module  (UC-11 to UC-18)', fs=6.0)

    ax.add_patch(plt.Rectangle((3.5, 1.0), 15.0, 11.5,
                                fc='none', ec=DEEP, lw=1.5, ls='--', zorder=1))
    ax.text(11.0, 12.3, '«system»  Noversa LaTeX', ha='center', va='center',
            fontsize=5.0, color=DEEP, fontweight='bold', style='italic')

    UCS = [
        ('UC-11', 5.5, 11.0, 'UC-11\nCreate LaTeX Document'),
        ('UC-12', 5.5,  8.8, 'UC-12\nEdit with Monaco'),
        ('UC-13', 5.5,  6.6, 'UC-13\nLive KaTeX Preview'),
        ('UC-14', 5.5,  4.4, 'UC-14\nGenerate LaTeX\n(NovaTeX AI)'),
        ('UC-15', 14.5, 11.0, 'UC-15\nCollaborate Real-Time'),
        ('UC-16', 14.5,  8.8, 'UC-16\nExport to Word (OMML)'),
        ('UC-17', 14.5,  6.6, 'UC-17\nExport to PDF'),
        ('UC-18', 14.5,  4.4, 'UC-18\nShare Document'),
    ]
    uc_pos = {}
    for uid, cx, cy, lbl in UCS:
        uce(ax, cx, cy, 2.6, 0.7, lbl, fs=4.5)
        uc_pos[uid] = (cx, cy)

    actor(ax, 1.5, 8.2, sc=1.0, label='Author / User', fs=5.0)
    actor(ax, 1.5, 3.5, sc=0.9, label='Collaborator', fs=4.5)
    actor(ax, 19.5, 6.0, sc=0.9, label='NovaTeX AI\n(GPT-4o)', fs=4.5)

    author_y = 8.2 - 0.13 - 0.35 - 0.28
    collab_y = 3.5 - 0.13 - 0.35 - 0.28

    for uid in ['UC-11','UC-12','UC-13','UC-14','UC-15','UC-16','UC-17','UC-18']:
        cx, cy = uc_pos[uid]
        ax.plot([1.5, cx-2.6], [author_y, cy], color=TMID, lw=0.8)
    for uid in ['UC-15','UC-18']:
        cx, cy = uc_pos[uid]
        ax.plot([1.5, cx-2.6], [collab_y, cy], color=TMID, lw=0.8)
    ax.plot([19.5, uc_pos['UC-14'][0]+2.6], [6.0, uc_pos['UC-14'][1]], color=TMID, lw=0.8)

    # «include» UC-14 → UC-12: PURPLE dashed
    x1, y1 = uc_pos['UC-14']
    x2, y2 = uc_pos['UC-12']
    arr(ax, x1, y1+0.7, x2, y2-0.7, color=PURPLE, lw=1.0, dashed=True, hw=0.06, hl=0.08)
    ax.text((x1+x2)/2-0.3, (y1+y2)/2, '«include»', ha='center', va='center', fontsize=4.5,
            color=PURPLE, fontweight='bold', style='italic', zorder=5,
            bbox=dict(fc=WHITE, ec=PURPLE, alpha=0.95, lw=0.8, boxstyle='round,pad=0.2'))

    plt.tight_layout(pad=0.1)
    savefig('fig_12_2')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 12.3 — Use Case: Noversa CalmFlow (UC-19 to UC-24)
# Spec: 2400×1500, «extend»=PURPLE dashed (NOT AMBER)
# ══════════════════════════════════════════════════════════════════════════════
def fig_12_3():
    fig, ax = plt.subplots(figsize=FS['fig_12_3'], facecolor=LGRAY)
    ax.set_xlim(0, 19)
    ax.set_ylim(0, 12.5)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 11.4, 19, 0.85,
              'Use Case Diagram  —  Noversa CalmFlow Module  (UC-19 to UC-24)', fs=5.8)

    ax.add_patch(plt.Rectangle((3.0, 0.8), 13.0, 10.3,
                                fc='none', ec=DEEP, lw=1.5, ls='--', zorder=1))
    ax.text(9.5, 10.9, '«system»  Noversa CalmFlow', ha='center', va='center',
            fontsize=5.0, color=DEEP, fontweight='bold', style='italic')

    UCS = [
        ('UC-19', 5.5, 9.2,  'UC-19\nUpload Document'),
        ('UC-20', 5.5, 7.0,  'UC-20\nBreak Down Goal'),
        ('UC-21', 5.5, 4.8,  'UC-21\nStart Focus Timer'),
        ('UC-22', 13.0, 9.2, 'UC-22\nView AI Summary'),
        ('UC-23', 13.0, 7.0, 'UC-23\nCustomize Settings'),
        ('UC-24', 13.0, 4.8, 'UC-24\nManage Tasks'),
    ]
    uc_pos = {}
    for uid, cx, cy, lbl in UCS:
        uce(ax, cx, cy, 2.5, 0.7, lbl, fs=4.5)
        uc_pos[uid] = (cx, cy)

    actor(ax, 1.3, 7.0, sc=1.0, label='User', fs=5.0)
    actor(ax, 17.2, 8.0, sc=0.9, label='Pebble AI\n(GPT-4o)', fs=4.5)

    user_bot = 7.0 - 0.13 - 0.35 - 0.28

    for uid in ['UC-19','UC-20','UC-21','UC-22','UC-23','UC-24']:
        cx, cy = uc_pos[uid]
        ax.plot([1.3, cx-2.5], [user_bot, cy], color=TMID, lw=0.8)
    for uid in ['UC-20','UC-22']:
        cx, cy = uc_pos[uid]
        ax.plot([17.2, cx+2.5], [8.0, cy], color=TMID, lw=0.8)

    # «extend» UC-20 → UC-22: PURPLE dashed (spec: "«extend» PURPLE dashed arrows")
    x1, y1 = uc_pos['UC-20']
    x2, y2 = uc_pos['UC-22']
    arr(ax, x1+2.5, y1, x2-2.5, y2, color=PURPLE, lw=1.2, dashed=True, hw=0.07, hl=0.10)
    ax.text((x1+x2)/2, (y1+y2)/2+0.4, '«extend»', ha='center', va='center', fontsize=4.5,
            color=PURPLE, fontweight='bold', style='italic', zorder=5,
            bbox=dict(fc=WHITE, ec=PURPLE, alpha=0.95, lw=0.8, boxstyle='round,pad=0.2'))

    plt.tight_layout(pad=0.1)
    savefig('fig_12_3')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 14.1 — Class Diagram (10 Classes)
# Spec: 3400×1900, DEEP headers, LIGHT attrs, LGRAY methods, STEEL assoc, PURPLE dep
# ══════════════════════════════════════════════════════════════════════════════
def fig_14_1():
    fig, ax = plt.subplots(figsize=FS['fig_14_1'], facecolor=LGRAY)
    ax.set_xlim(0, 34)
    ax.set_ylim(0, 19)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0, 17.7, 34, 1.0,
              'Class Diagram  —  Noversa AI Platform Domain Model  (10 Classes)', fs=6.5)

    CW, CH = 5.4, 5.2
    HDR = 0.65
    MH  = 1.5
    ATH = CH - HDR - MH

    classes = [
        ('User',           0.5, 11.0,
         ['+id: serial PK', '+email: varchar', '-password_hash: varchar',
          '+name: varchar', '+role: varchar', '+created_at: ts'],
         ['+register()', '+login()', '+changePassword()']),
        ('Conversation',   6.5, 11.0,
         ['+id: serial PK', '+user_id: int FK', '+title: varchar',
          '+created_at: ts', '+updated_at: ts'],
         ['+create()', '+list()', '+delete()']),
        ('Message',       12.5, 11.0,
         ['+id: serial PK', '+conversation_id: int FK', '+role: varchar',
          '+content: text', '+created_at: ts'],
         ['+save()']),
        ('File',          18.5, 11.0,
         ['+id: serial PK', '+user_id: int FK', '+original_name: varchar',
          '+stored_name: varchar', '+mime_type: varchar', '+size_bytes: int'],
         ['+upload()', '+download()', '+delete()']),
        ('Job',           24.5, 11.0,
         ['+id: serial PK', '+user_id: int FK', '+tool_id: varchar',
          '+status: varchar', '+input_file_id: int FK', '+parameters: jsonb'],
         ['+create()', '+execute()', '+getStatus()']),
        ('Session',        0.5,  4.0,
         ['+sid: varchar PK', '+sess: jsonb', '+expired: ts',
          '+user_id: int FK'],
         ['+create()', '+validate()', '+destroy()']),
        ('LatexDocument',  6.5,  4.0,
         ['+id: serial PK', '+user_id: int FK', '+title: varchar',
          '+content: text', '+yjs_state: text'],
         ['+save()', '+exportWord()', '+exportPDF()']),
        ('Team',          12.5,  4.0,
         ['+id: serial PK', '+owner_id: int FK', '+name: varchar',
          '+slug: varchar', '+created_at: ts'],
         ['+create()', '+addMember()', '+remove()']),
        ('TeamMembership',18.5,  4.0,
         ['+id: serial PK', '+team_id: int FK', '+user_id: int FK',
          '+role: varchar', '+created_at: ts'],
         ['+join()', '+leave()']),
        ('CalmFlowPrefs', 24.5,  4.0,
         ['+id: serial PK', '+user_id: int FK', '+font_family: varchar',
          '+font_size: int', '+theme: varchar'],
         ['+save()', '+load()', '+reset()']),
    ]
    class_pos = {}

    for cname, cx, cy, attrs, methods in classes:
        class_pos[cname] = (cx, cy)
        bh = EH = CH
        ATH_ = CH - HDR - MH

        ax.add_patch(FancyBboxPatch((cx, cy+CH-HDR), CW, HDR,
                                    boxstyle="round,pad=0.01",
                                    fc=DEEP, ec=DEEP, lw=1.0, zorder=2))
        ax.text(cx+CW/2, cy+CH-HDR/2, cname,
                ha='center', va='center', fontsize=4.8, fontweight='bold',
                color=WHITE, zorder=3)

        ax.add_patch(FancyBboxPatch((cx, cy+MH), CW, ATH_,
                                    boxstyle="round,pad=0.01",
                                    fc=LIGHT, ec=DEEP, lw=1.0, zorder=2))
        n = len(attrs)
        for i, a in enumerate(attrs):
            yp = cy + MH + ATH_ - (i+1)*ATH_/(n+0.5)
            col = AMBER if 'PK' in a else TDARK
            fw = 'bold' if 'PK' in a else 'normal'
            fs = 3.5 if len(a) > 22 else 3.9
            ax.text(cx+0.12, yp, a, ha='left', va='center',
                    fontsize=fs, color=col, fontweight=fw, zorder=3)

        ax.add_patch(FancyBboxPatch((cx, cy), CW, MH,
                                    boxstyle="round,pad=0.01",
                                    fc=LGRAY, ec=DEEP, lw=1.0, zorder=2))
        nm = len(methods)
        for i, m in enumerate(methods):
            yp = cy + MH - (i+1)*MH/(nm+0.5)
            ax.text(cx+0.12, yp, m, ha='left', va='center',
                    fontsize=3.6, color=TMID, zorder=3)

    def ctop(cn, f=0.5): cx, cy = class_pos[cn]; return (cx+f*CW, cy+CH)
    def cbot(cn, f=0.5): cx, cy = class_pos[cn]; return (cx+f*CW, cy)
    def crgt(cn, f=0.5): cx, cy = class_pos[cn]; return (cx+CW, cy+f*CH)
    def clft(cn, f=0.5): cx, cy = class_pos[cn]; return (cx, cy+f*CH)

    def rel(p1, p2, m1='', m2='', col=STEEL, dashed=False, lbl=''):
        x1, y1 = p1; x2, y2 = p2
        ls = '--' if dashed else '-'
        ax.plot([x1, x2], [y1, y2], color=col, lw=1.0, linestyle=ls, zorder=2)
        ax.annotate('', xy=(x2, y2), xytext=((x1*3+x2)/4, (y1*3+y2)/4),
                    arrowprops=dict(arrowstyle='->', color=col, lw=1.0, linestyle=ls), zorder=3)
        if m1: ax.text(x1+0.08*(x2-x1), y1+0.08*(y2-y1), m1, fontsize=3.5, color=TMID, zorder=4)
        if m2: ax.text(x2-0.12*(x2-x1), y2-0.12*(y2-y1), m2, fontsize=3.5, color=TMID, zorder=4)
        if lbl:
            ax.text((x1+x2)/2, (y1+y2)/2+0.2, lbl, ha='center', va='bottom',
                    fontsize=3.5, color=col, zorder=4)

    rel(crgt('User',0.7), clft('Conversation',0.7), m1='1', m2='*')
    rel(crgt('Conversation',0.7), clft('Message',0.7), m1='1', m2='*')
    rel(crgt('File',0.5), clft('Job',0.6), m1='1', m2='*', lbl='input')
    rel(crgt('File',0.4), clft('Job',0.4), m1='1', m2='0..1', lbl='output')

    polyarr(ax, [ctop('User',0.5), (class_pos['User'][0]+CW*0.5, 17.2),
                 (class_pos['File'][0]+CW*0.5, 17.2), ctop('File',0.5)],
            color=STEEL, lw=1.0, label='  1 : *  ', fs=3.5)

    # Team 1 – TeamMembership *  (retained, correct)
    rel(crgt('Team',0.5), clft('TeamMembership',0.5), m1='1', m2='*')

    # User → Session: PURPLE dashed dependency
    polyarr(ax, [cbot('User',0.25), (class_pos['User'][0]+CW*0.25, 10.5),
                 (class_pos['Session'][0]+CW*0.5, 10.5), ctop('Session',0.5)],
            color=PURPLE, lw=1.0, label='  dependency  ', fs=3.5)

    # User 1 – LatexDocument *
    polyarr(ax, [cbot('User',0.5), (class_pos['User'][0]+CW*0.5, 10.6),
                 (class_pos['LatexDocument'][0]+CW*0.5, 10.6), ctop('LatexDocument',0.5)],
            color=STEEL, lw=1.0, label='  1 : *  ', fs=3.5)

    # User 1 – Team *
    polyarr(ax, [cbot('User',0.7), (class_pos['User'][0]+CW*0.7, 10.7),
                 (class_pos['Team'][0]+CW*0.5, 10.7), ctop('Team',0.5)],
            color=STEEL, lw=1.0, label='  1 : *  ', fs=3.5)

    # TeamMembership * – User 1  (REQUIRED relationship)
    polyarr(ax, [ctop('TeamMembership',0.5),
                 (class_pos['TeamMembership'][0]+CW*0.5, 10.5),
                 (class_pos['User'][0]+CW*0.85, 10.5), cbot('User',0.85)],
            color=STEEL, lw=1.0, label='  * : 1  ', fs=3.5)

    # User 1 – CalmFlowPreferences 1  (REQUIRED relationship)
    polyarr(ax, [ctop('CalmFlowPrefs',0.5),
                 (class_pos['CalmFlowPrefs'][0]+CW*0.5, 10.8),
                 (class_pos['User'][0]+CW*0.95, 10.8), cbot('User',0.95)],
            color=STEEL, lw=1.0, label='  1 : 1  ', fs=3.5)

    ax.plot([0, 34], [10.2, 10.2], color=BORDER, lw=0.6, ls=':', zorder=1)

    plt.tight_layout(pad=0.1)
    savefig('fig_14_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 9.5 — Yjs CRDT Collaboration Architecture (2600×1300 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_9_5():
    fig, ax = plt.subplots(figsize=FS['fig_9_5'], facecolor=LGRAY)
    ax.set_xlim(0, 26); ax.set_ylim(0, 13)
    ax.set_facecolor(LGRAY); ax.axis('off')
    title_bar(ax, 0, 11.8, 26, 0.9,
              'Yjs CRDT Collaboration Architecture  —  Noversa LaTeX', fs=6.0)

    BW, BH, HDR = 4.2, 2.4, 0.55
    comps = [
        (1.0,  5.4, 'Y.Doc\n(in-memory)',      'Y.Doc instance\nper document\nYATA algorithm'),
        (7.4,  5.4, 'y-monaco\nbinding',        'Monaco editor\nbound to Y.Text\nLocal edits synced'),
        (13.8, 5.4, 'y-websocket\nServer',      'Broadcasts updates\nto all clients\nAwareness protocol'),
        (20.2, 5.4, 'PostgreSQL\n(binary snap)', 'yjs_state column\nBase64 UPSERT\nCold-start recovery'),
    ]
    for cx, cy, hdr_t, body_t in comps:
        ax.add_patch(FancyBboxPatch((cx, cy+BH-HDR), BW, HDR,
                                    boxstyle='round,pad=0.02', fc=DEEP, ec=DEEP, lw=1.0, zorder=2))
        ax.text(cx+BW/2, cy+BH-HDR/2, hdr_t, ha='center', va='center',
                fontsize=4.8, fontweight='bold', color=WHITE, zorder=3, multialignment='center')
        ax.add_patch(FancyBboxPatch((cx, cy), BW, BH-HDR,
                                    boxstyle='round,pad=0.02', fc=LIGHT, ec=DEEP, lw=1.0, zorder=2))
        ax.text(cx+BW/2, cy+(BH-HDR)/2, body_t, ha='center', va='center',
                fontsize=3.8, color=TDARK, zorder=3, multialignment='center')

    for x1, x2, y, lbl in [(5.2, 7.4, 6.55, 'Y.Doc update\n(YATA op)'),
                            (11.6, 13.8, 6.55, 'broadcast\n(all clients)'),
                            (18.0, 20.2, 6.55, 'UPSERT\nyjs_state')]:
        arr(ax, x1, y, x2, y, color=STEEL, lw=1.5, label=lbl, fs=4.0)

    ax.add_patch(FancyBboxPatch((15.5, 2.6), 3.5, 1.2,
                                boxstyle='round,pad=0.04', fc=AMBER, ec=AMBER, lw=1.0, zorder=3))
    ax.text(17.25, 3.2, '2 s debounce\ntimer', ha='center', va='center',
            fontsize=4.2, fontweight='bold', color=WHITE, zorder=4, multialignment='center')
    ax.annotate('', xy=(17.25, 3.8), xytext=(15.9, 5.4),
                arrowprops=dict(arrowstyle='->', color=STEEL, lw=1.2), zorder=3)
    ax.annotate('', xy=(21.1, 5.4), xytext=(19.0, 3.8),
                arrowprops=dict(arrowstyle='->', color=STEEL, lw=1.2), zorder=3)
    ax.text(16.5, 4.7, 'debounced\nwrite', ha='center', va='center',
            fontsize=3.5, color=TMID, style='italic', zorder=4)

    aw = [(15.9, 7.75), (15.9, 10.2), (3.1, 10.2), (3.1, 7.75)]
    for i in range(len(aw)-1):
        x1,y1=aw[i]; x2,y2=aw[i+1]
        if i < len(aw)-2:
            ax.plot([x1,x2],[y1,y2], color=PURPLE, lw=1.2, ls='dashed', zorder=2)
        else:
            ax.annotate('', xy=(x2,y2), xytext=(x1,y1),
                        arrowprops=dict(arrowstyle='->', color=PURPLE, lw=1.2, linestyle='dashed'), zorder=3)
    ax.text(9.5, 10.7, 'awareness updates  (cursor positions)',
            ha='center', va='center', fontsize=4.0, color=PURPLE,
            fontweight='bold', style='italic', zorder=4,
            bbox=dict(fc=WHITE, ec=PURPLE, alpha=0.92, lw=0.7, boxstyle='round,pad=0.2'))

    lx, ly = 0.3, 0.4
    ax.add_patch(FancyBboxPatch((lx, ly), 14.5, 1.3,
                                boxstyle='round,pad=0.04', fc=WHITE, ec=BORDER, lw=0.8, zorder=4))
    ax.text(lx+0.2, ly+1.0, 'Legend:', fontsize=4.0, fontweight='bold', color=TDARK, zorder=5)
    ax.annotate('', xy=(lx+4.0, ly+0.55), xytext=(lx+2.5, ly+0.55),
                arrowprops=dict(arrowstyle='->', color=STEEL, lw=1.0), zorder=5)
    ax.text(lx+4.2, ly+0.55, '= CRDT state propagation', fontsize=3.8, color=TDARK, va='center', zorder=5)
    ax.annotate('', xy=(lx+11.0, ly+0.55), xytext=(lx+9.5, ly+0.55),
                arrowprops=dict(arrowstyle='->', color=PURPLE, lw=1.0, linestyle='dashed'), zorder=5)
    ax.text(lx+11.2, ly+0.55, '= Awareness', fontsize=3.8, color=PURPLE, va='center', zorder=5)

    plt.tight_layout(pad=0.1)
    savefig('fig_9_5')


# ══════════════════════════════════════════════════════════════════════════════
# Activity Diagram helpers (shared by 11_1 and 11_2)
# ══════════════════════════════════════════════════════════════════════════════
def _act(ax, cx, cy, w, h, label, fs=4.5):
    ax.add_patch(FancyBboxPatch((cx-w/2, cy-h/2), w, h,
                                boxstyle='round,pad=0.02', fc=LIGHT, ec=STEEL, lw=1.2, zorder=2))
    ax.text(cx, cy, label, ha='center', va='center', fontsize=fs,
            color=TDARK, fontweight='bold', zorder=3, multialignment='center')

def _dmnd(ax, cx, cy, w, h, label, fs=4.0):
    pts = [(cx, cy+h/2), (cx+w/2, cy), (cx, cy-h/2), (cx-w/2, cy)]
    ax.add_patch(plt.Polygon(pts, fc=AMBER, ec=DEEP, lw=1.2, zorder=2))
    ax.text(cx, cy, label, ha='center', va='center', fontsize=fs,
            fontweight='bold', color=WHITE, zorder=3, multialignment='center')

def _start(ax, cx, cy, r=0.25):
    ax.add_patch(plt.Circle((cx, cy), r, fc=TDARK, ec=TDARK, lw=1.5, zorder=5))

def _end(ax, cx, cy):
    ax.add_patch(plt.Circle((cx, cy), 0.4, fc=TDARK, ec=TDARK, lw=1.5, zorder=3))
    ax.add_patch(plt.Circle((cx, cy), 0.26, fc=WHITE, ec=WHITE, lw=0.5, zorder=4))
    ax.add_patch(plt.Circle((cx, cy), 0.14, fc=TDARK, ec=TDARK, lw=1.5, zorder=5))

def _va(ax, cx, y1, y2):
    ax.annotate('', xy=(cx, y2), xytext=(cx, y1),
                arrowprops=dict(arrowstyle='->', color=TEAL, lw=1.2), zorder=3)

def _vl(ax, cx, y1, y2):
    ax.plot([cx, cx], [y1, y2], color=TDARK, lw=1.0, zorder=2)

def _hl(ax, x1, x2, y):
    ax.plot([x1, x2], [y, y], color=TDARK, lw=1.0, zorder=2)


# ══════════════════════════════════════════════════════════════════════════════
# Figure 11.1 — Activity Diagram: User Registration (1950×2600 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_11_1():
    fig, ax = plt.subplots(figsize=FS['fig_11_1'], facecolor=LGRAY)
    ax.set_xlim(0, 13); ax.set_ylim(0, 17.33)
    ax.set_facecolor(LGRAY); ax.axis('off')
    title_bar(ax, 0, 16.2, 13, 0.85,
              'Activity Diagram: User Registration and Authentication', fs=5.8)

    MC = 6.5
    AW, AH = 5.0, 1.1
    DW, DH = 2.2, 1.8

    rows = [15.5, 14.0, 12.3, 10.5, 9.0, 7.3, 5.8, 4.3, 2.8, 1.4]

    _start(ax, MC, rows[0])
    _vl(ax, MC, rows[0]-0.25, rows[1]+AH/2)
    _act(ax, MC, rows[1], AW, AH, 'Submit Registration Form')

    _va(ax, MC, rows[1]-AH/2, rows[2]+DH/2)
    _dmnd(ax, MC, rows[2], DW, DH, 'Zod\nValid?')

    # No branch → Show Error (left)
    _hl(ax, MC-DW/2, 2.5, rows[2])
    _vl(ax, 2.5, rows[2], rows[1]+AH/2)
    ax.annotate('', xy=(MC-AW/2, rows[1]), xytext=(2.5, rows[1]+AH/2),
                arrowprops=dict(arrowstyle='->', color=TEAL, lw=1.2), zorder=3)
    _act(ax, 2.5, rows[2]-0.6, 3.0, 0.9, 'Show\nField Error', fs=4.0)
    ax.text(3.8, rows[2]+0.2, 'No', fontsize=4.2, color=AMBER, fontweight='bold')

    # Yes branch → down
    _va(ax, MC, rows[2]-DH/2, rows[3]+DH/2)
    ax.text(MC+0.2, rows[2]-0.5, 'Yes', fontsize=4.2, color=STEEL, fontweight='bold')
    _dmnd(ax, MC, rows[3], DW, DH, 'Email\nExists?')

    # Yes branch → Return 409 (right)
    _hl(ax, MC+DW/2, 10.5, rows[3])
    _act(ax, 10.5, rows[3], 3.5, 0.9, 'Return 409\nConflict', fs=4.0)
    ax.text(MC+DW/2+0.2, rows[3]+0.2, 'Yes', fontsize=4.2, color=AMBER, fontweight='bold')

    # No branch → proceed
    _va(ax, MC, rows[3]-DH/2, rows[4]+AH/2)
    ax.text(MC+0.2, rows[3]-0.5, 'No', fontsize=4.2, color=STEEL, fontweight='bold')

    for i, (r, lbl) in enumerate([(rows[4], 'bcrypt hash (12 rounds)'),
                                   (rows[5], 'INSERT INTO users'),
                                   (rows[6], 'Issue httpOnly\nsession cookie'),
                                   (rows[7], 'Redirect → /chat')]):
        _act(ax, MC, r, AW, AH, lbl)
        if i < 3:
            _va(ax, MC, r-AH/2, rows[i+5]-AH/2)

    _vl(ax, MC, rows[7]-AH/2, rows[8]+0.4)
    _end(ax, MC, rows[8])

    # Legend
    lx, ly = 0.2, 0.3
    ax.add_patch(FancyBboxPatch((lx, ly), 5.5, 1.5,
                                boxstyle='round,pad=0.04', fc=WHITE, ec=BORDER, lw=0.8, zorder=4))
    ax.text(lx+0.2, ly+1.25, 'Legend:', fontsize=4.0, fontweight='bold', color=TDARK, zorder=5)
    ax.add_patch(FancyBboxPatch((lx+0.2, ly+0.7), 1.2, 0.4,
                                boxstyle='round,pad=0.02', fc=LIGHT, ec=STEEL, lw=1.0, zorder=5))
    ax.text(lx+0.8, ly+0.9, 'Action', fontsize=3.5, ha='center', va='center', color=TDARK, zorder=6)
    ax.add_patch(plt.Polygon([(lx+2.5, ly+0.9+0.22), (lx+2.5+0.55, ly+0.9),
                               (lx+2.5, ly+0.9-0.22), (lx+2.5-0.55, ly+0.9)],
                              fc=AMBER, ec=DEEP, lw=1.0, zorder=5))
    ax.text(lx+2.5, ly+0.9, '⬦', ha='center', va='center', fontsize=5, color=WHITE, zorder=6)
    ax.text(lx+3.2, ly+0.9, 'Decision', fontsize=3.5, va='center', color=TDARK, zorder=6)
    ax.add_patch(plt.Circle((lx+0.5, ly+0.35), 0.15, fc=TDARK, ec=TDARK, zorder=5))
    ax.text(lx+0.8, ly+0.35, 'Start', fontsize=3.5, va='center', color=TDARK, zorder=6)
    ax.add_patch(plt.Circle((lx+2.5, ly+0.35), 0.22, fc=TDARK, ec=TDARK, zorder=5))
    ax.add_patch(plt.Circle((lx+2.5, ly+0.35), 0.14, fc=WHITE, ec=WHITE, zorder=6))
    ax.add_patch(plt.Circle((lx+2.5, ly+0.35), 0.08, fc=TDARK, ec=TDARK, zorder=7))
    ax.text(lx+2.85, ly+0.35, 'End', fontsize=3.5, va='center', color=TDARK, zorder=8)

    plt.tight_layout(pad=0.1)
    savefig('fig_11_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 11.2 — Activity Diagram: AI Chat PDF Processing (1950×3200 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_11_2():
    fig, ax = plt.subplots(figsize=FS['fig_11_2'], facecolor=LGRAY)
    ax.set_xlim(0, 13); ax.set_ylim(0, 21.33)
    ax.set_facecolor(LGRAY); ax.axis('off')
    title_bar(ax, 0, 20.3, 13, 0.85,
              'Activity Diagram: AI Chat PDF Processing', fs=5.8)

    MC = 6.5; AW, AH = 5.0, 1.1; DW, DH = 2.4, 1.8

    # Rows top-to-bottom
    r = {'start': 19.5, 'type': 18.3, 'intent_q': 16.7,
         'file_q': 15.0, 'mode_q': 13.3, 'fork': 11.8,
         'jobA': 10.3, 'jobB': 10.3, 'join': 9.0,
         'execute': 7.8, 'update': 6.5, 'sse': 5.2,
         'cron': 3.9, 'end': 2.6}

    _start(ax, MC, r['start'])
    _vl(ax, MC, r['start']-0.25, r['type']+AH/2)
    _act(ax, MC, r['type'], AW, AH, 'User types natural language message')

    _va(ax, MC, r['type']-AH/2, r['intent_q']+DH/2)
    _dmnd(ax, MC, r['intent_q'], DW, DH, 'Intent in\nDECISION\nTABLE?')

    # No → Return [OPTIONS] and loop back
    _hl(ax, MC+DW/2, 11.0, r['intent_q'])
    _vl(ax, 11.0, r['intent_q'], r['type']-AH/2-0.2)
    ax.annotate('', xy=(MC+AW/2, r['type']), xytext=(11.0, r['type']-AH/2+0.3),
                arrowprops=dict(arrowstyle='->', color=TEAL, lw=1.2), zorder=3)
    _act(ax, 10.8, r['intent_q']-0.6, 2.5, 0.9, 'Return\n[OPTIONS]', fs=4.0)
    ax.text(MC+DW/2+0.15, r['intent_q']+0.25, 'No', fontsize=4.2, color=AMBER, fontweight='bold')
    ax.text(MC+0.2, r['intent_q']-0.7, 'Yes', fontsize=4.2, color=STEEL, fontweight='bold')

    _va(ax, MC, r['intent_q']-DH/2, r['file_q']+DH/2)
    _dmnd(ax, MC, r['file_q'], DW, DH, 'File\nuploaded?')

    # No → request upload and loop
    _hl(ax, MC-DW/2, 2.0, r['file_q'])
    _vl(ax, 2.0, r['file_q'], r['type']-AH/2-0.2)
    ax.annotate('', xy=(MC-AW/2, r['type']), xytext=(2.0, r['type']-AH/2+0.3),
                arrowprops=dict(arrowstyle='->', color=TEAL, lw=1.2), zorder=3)
    _act(ax, 2.2, r['file_q']-0.6, 2.5, 0.9, 'AI requests\nfile upload', fs=4.0)
    ax.text(MC-DW/2-0.85, r['file_q']+0.25, 'No', fontsize=4.2, color=AMBER, fontweight='bold')
    ax.text(MC+0.2, r['file_q']-0.7, 'Yes', fontsize=4.2, color=STEEL, fontweight='bold')

    _va(ax, MC, r['file_q']-DH/2, r['mode_q']+DH/2)
    _dmnd(ax, MC, r['mode_q'], DW, DH, 'Mode A\nor B?')

    # Mode A (left): merge tool
    _hl(ax, MC-DW/2, 2.8, r['mode_q'])
    _vl(ax, 2.8, r['mode_q'], r['fork']+0.09)
    ax.text(2.2, r['mode_q']+0.25, 'A (merge)', fontsize=4.0, color=STEEL, fontweight='bold')

    # Mode B (right): fan-out
    _hl(ax, MC+DW/2, 10.2, r['mode_q'])
    _vl(ax, 10.2, r['mode_q'], r['fork']+0.09)
    ax.text(MC+DW/2+0.1, r['mode_q']+0.25, 'B (fan-out)', fontsize=4.0, color=STEEL, fontweight='bold')

    # Fork bar
    ax.add_patch(plt.Rectangle((1.5, r['fork']-0.09), 10.0, 0.18,
                                fc=DEEP, ec=DEEP, lw=0, zorder=3))
    ax.text(0.4, r['fork'], 'FORK', fontsize=3.8, color=DEEP, fontweight='bold', va='center')

    # Parallel actions
    _vl(ax, 2.8, r['fork']-0.09, r['jobA']+AH/2)
    _act(ax, 2.8, r['jobA'], 3.5, AH, 'merge tool\ndispatch', fs=4.2)
    _vl(ax, 10.2, r['fork']-0.09, r['jobB']+AH/2)
    _act(ax, 10.2, r['jobB'], 3.5, AH, 'parallel job\nper file', fs=4.2)

    # Join bar
    _vl(ax, 2.8, r['jobA']-AH/2, r['join']+0.09)
    _vl(ax, 10.2, r['jobB']-AH/2, r['join']+0.09)
    ax.add_patch(plt.Rectangle((1.5, r['join']-0.09), 10.0, 0.18,
                                fc=DEEP, ec=DEEP, lw=0, zorder=3))
    ax.text(0.4, r['join'], 'JOIN', fontsize=3.8, color=DEEP, fontweight='bold', va='center')

    # Sequential after join
    _hl(ax, 2.8, 10.2, r['join']-0.09)
    _va(ax, MC, r['join']-0.09, r['execute']+AH/2)
    for row, lbl in [(r['execute'], 'pdf-lib / LibreOffice\nexecution'),
                     (r['update'],  'UPDATE jobs\nstatus = completed'),
                     (r['sse'],     'SSE download URL\n→ browser'),
                     (r['cron'],    '24h cron deletes file\n(privacy-by-design)')]:
        _act(ax, MC, row, AW, AH, lbl)

    _va(ax, MC, r['execute']-AH/2, r['update']+AH/2)
    _va(ax, MC, r['update']-AH/2, r['sse']+AH/2)
    _va(ax, MC, r['sse']-AH/2, r['cron']+AH/2)
    _vl(ax, MC, r['cron']-AH/2, r['end']+0.4)
    _end(ax, MC, r['end'])

    plt.tight_layout(pad=0.1)
    savefig('fig_11_2')


# ── Sequence diagram helpers ────────────────────────────────────────────────
def _seq_setup(ax, lifelines, title, xlim, ylim, hdr_top, hdr_h=1.0, bot_y=0.5):
    """Draw title + lifeline headers + dashed verticals. Returns list of cx values."""
    W = xlim
    title_bar(ax, 0, ylim-hdr_h*1.05, W, hdr_h*1.0, title, fs=5.8)
    n = len(lifelines)
    margin = 2.5
    span = W - 2*margin
    step = span / (n-1) if n > 1 else 0
    xs = [margin + i*step for i in range(n)]
    hw = min(step*0.45, 3.8)
    for i, (cx, lbl) in enumerate(zip(xs, lifelines)):
        ax.add_patch(FancyBboxPatch((cx-hw/2, hdr_top-hdr_h), hw, hdr_h,
                                    boxstyle='round,pad=0.02', fc=DEEP, ec=DEEP, lw=1.0, zorder=3))
        ax.text(cx, hdr_top-hdr_h/2, lbl, ha='center', va='center',
                fontsize=3.8, fontweight='bold', color=WHITE, zorder=4, multialignment='center')
        ax.plot([cx, cx], [hdr_top-hdr_h, bot_y], color=BORDER, lw=0.8, ls='dashed', zorder=1)
    return xs

def _act_bar(ax, cx, y1, y2, w=0.22):
    ax.add_patch(plt.Rectangle((cx-w/2, y2), w, y1-y2,
                                fc=STEEL, ec=DEEP, lw=0.5, zorder=3, alpha=0.7))

def _msg(ax, xs, frm, to, y, label='', ret=False, fs=3.6):
    color = PURPLE if ret else STEEL
    ls = 'dashed' if ret else 'solid'
    x1, x2 = xs[frm], xs[to]
    ax.annotate('', xy=(x2, y), xytext=(x1, y),
                arrowprops=dict(arrowstyle='->,head_width=0.07,head_length=0.09',
                                color=color, lw=1.0, linestyle=ls), zorder=4)
    mx = (x1+x2)/2
    off = 0.18
    ax.text(mx, y+off, label, ha='center', va='bottom', fontsize=fs, color=TMID,
            style='italic', zorder=5,
            bbox=dict(fc=WHITE, ec='none', alpha=0.9, pad=0.5, boxstyle='round,pad=0.1'))

def _note(ax, x, y, w, h, text, fs=3.5):
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                                boxstyle='round,pad=0.04', fc=AMBER, ec=AMBER, lw=0.8, zorder=5,
                                alpha=0.9))
    ax.text(x+w/2, y+h/2, text, ha='center', va='center', fontsize=fs,
            color=TDARK, fontweight='bold', zorder=6, multialignment='center')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 13.1 — Sequence Diagram: AI Chat PDF Processing (3400×2200 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_13_1():
    fig, ax = plt.subplots(figsize=FS['fig_13_1'], facecolor=LGRAY)
    ax.set_xlim(0, 34); ax.set_ylim(0, 22)
    ax.set_facecolor(LGRAY); ax.axis('off')

    lifelines = ['User', 'Browser', 'API Server', 'AI Engine',
                 'PDF Worker', 'Database', 'File System']
    hdr_top = 20.5
    xs = _seq_setup(ax, lifelines, 'Sequence Diagram: AI Chat PDF Processing  ([TOOL_READY] Flow)',
                    34, 22, hdr_top, hdr_h=1.2, bot_y=0.5)

    msgs = [
        (0, 1, 19.0, 'type natural language message', False),
        (1, 2, 17.6, 'POST /api/.../messages (SSE)', False),
        (2, 3, 16.2, 'GPT-4o prompt + DECISION TABLE', False),
        (3, 2, 14.8, '[TOOL_READY:compress_pdf] + tokens', True),
        (1, 2, 13.4, 'POST /api/files (multipart upload)', False),
        (2, 4, 12.0, 'execute compress_pdf (pdf-lib)', False),
        (4, 5, 10.6, 'INSERT jobs + UPDATE status=completed', False),
        (4, 6, 9.2,  'write output file to uploads/', False),
        (5, 4, 7.8,  'job record confirmed', True),
        (2, 1, 6.4,  'SSE: download_url event', True),
        (1, 0, 5.0,  'show download card + suggestions', True),
    ]
    for frm, to, y, lbl, ret in msgs:
        _msg(ax, xs, frm, to, y, lbl, ret)

    # Activation bars
    _act_bar(ax, xs[1], 19.0, 4.5)
    _act_bar(ax, xs[2], 17.6, 6.0)
    _act_bar(ax, xs[3], 16.2, 14.5)
    _act_bar(ax, xs[4], 12.0, 7.5)
    _act_bar(ax, xs[5], 10.6, 7.5)
    _act_bar(ax, xs[6], 9.2,  8.8)

    # Note box on TOOL_READY
    _note(ax, xs[2]+0.3, 13.5, 8.5, 0.9,
          '[TOOL_READY] eliminates manual tool selection\n'
          '— automated execution without user intervention')

    # Step numbers
    for i, (frm, to, y, lbl, ret) in enumerate(msgs):
        ax.text(min(xs[frm], xs[to])-0.5, y, str(i+1), ha='center', va='center',
                fontsize=3.4, color=TDARK, fontweight='bold',
                bbox=dict(fc=LIGHT, ec=BORDER, lw=0.5, boxstyle='round,pad=0.1'), zorder=6)

    plt.tight_layout(pad=0.1)
    savefig('fig_13_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 13.2 — Sequence Diagram: LaTeX CRDT Collaboration (3400×2000 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_13_2():
    fig, ax = plt.subplots(figsize=FS['fig_13_2'], facecolor=LGRAY)
    ax.set_xlim(0, 34); ax.set_ylim(0, 20)
    ax.set_facecolor(LGRAY); ax.axis('off')

    lifelines = ['Author A\nBrowser', 'y-websocket\nServer', 'Author B\nBrowser',
                 'PostgreSQL', 'KaTeX\nRenderer']
    hdr_top = 18.5
    xs = _seq_setup(ax, lifelines,
                    'Sequence Diagram: LaTeX Real-Time Collaboration  (Yjs CRDT)',
                    34, 20, hdr_top, hdr_h=1.2, bot_y=0.5)

    msgs = [
        (0, 1, 17.0, 'Y.Doc update (YATA op)', False),
        (1, 2, 15.5, 'broadcast update to Author B', False),
        (2, 4, 14.0, 're-render KaTeX preview', False),
        (1, 3, 12.5, 'UPSERT yjs_state  (2 s debounce)', True),
        (3, 1, 11.0, 'snapshot saved', True),
        (0, 1, 9.5,  'awareness update (cursor pos)', True),
        (1, 2, 8.0,  'awareness broadcast', True),
        (2, 0, 6.5,  'remote cursor visible on A', True),
    ]
    for frm, to, y, lbl, ret in msgs:
        _msg(ax, xs, frm, to, y, lbl, ret)

    # Debounce annotation
    ax.text(xs[1]+0.4, 13.2, '2 s debounce\n(no write per keystroke)',
            fontsize=3.4, color=TMID, style='italic', va='center',
            bbox=dict(fc=LIGHT, ec=BORDER, alpha=0.9, lw=0.6, boxstyle='round,pad=0.15'))

    _act_bar(ax, xs[0], 17.0, 5.5)
    _act_bar(ax, xs[1], 17.0, 7.5)
    _act_bar(ax, xs[2], 15.5, 6.0)
    _act_bar(ax, xs[3], 12.5, 10.7)

    _note(ax, xs[1]+0.3, 4.5, 10.5, 1.1,
          'CRDT convergence guarantee — both Y.Doc instances reach identical state\n'
          'without coordination  (YATA algorithm, mathematically proven)')

    for i, (frm, to, y, lbl, ret) in enumerate(msgs):
        ax.text(min(xs[frm], xs[to])-0.5, y, str(i+1), ha='center', va='center',
                fontsize=3.4, color=TDARK, fontweight='bold',
                bbox=dict(fc=LIGHT, ec=BORDER, lw=0.5, boxstyle='round,pad=0.1'), zorder=6)

    plt.tight_layout(pad=0.1)
    savefig('fig_13_2')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 13.3 — Sequence Diagram: CalmFlow ###ACTIONS Flow (3400×2000 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_13_3():
    fig, ax = plt.subplots(figsize=FS['fig_13_3'], facecolor=LGRAY)
    ax.set_xlim(0, 34); ax.set_ylim(0, 20)
    ax.set_facecolor(LGRAY); ax.axis('off')

    lifelines = ['User\nBrowser', 'CalmFlow\nAPI', 'Safety\nScreener',
                 'OpenAI\nGPT-4o', 'PostgreSQL']
    hdr_top = 18.5
    xs = _seq_setup(ax, lifelines,
                    'Sequence Diagram: CalmFlow Pebble AI Chat  (###ACTIONS Flow)',
                    34, 20, hdr_top, hdr_h=1.2, bot_y=0.5)

    msgs = [
        (0, 1, 17.0, 'POST /api/chat  {message}', False),
        (1, 2, 15.5, 'check severity', False),
        (2, 1, 14.0, 'severity < 5 → proceed', True),
        (1, 3, 12.5, 'GPT-4o + 12-block Pebble prompt', False),
        (3, 1, 11.0, 'SSE token stream + ###ACTIONS[{…}]###', True),
        (1, 4, 9.5,  'INSERT message', False),
        (1, 4, 8.0,  'INSERT task (from ###ACTIONS parser)', False),
        (4, 1, 6.5,  'task_id confirmed', True),
        (1, 0, 5.0,  'SSE: task_created event', True),
    ]
    for frm, to, y, lbl, ret in msgs:
        _msg(ax, xs, frm, to, y, lbl, ret)

    _act_bar(ax, xs[1], 17.0, 4.5)
    _act_bar(ax, xs[2], 15.5, 13.7)
    _act_bar(ax, xs[3], 12.5, 10.7)
    _act_bar(ax, xs[4], 9.5,  6.2)

    # Safety screener alt box
    _note(ax, xs[1]+0.3, 13.0, 12.0, 1.0,
          'alt  [severity ≥ 5]:  return HTTP 200 calm response  (no GPT call)\n'
          '— protects neurodiverse users from alarming error codes')

    for i, (frm, to, y, lbl, ret) in enumerate(msgs):
        ax.text(min(xs[frm], xs[to])-0.5, y, str(i+1), ha='center', va='center',
                fontsize=3.4, color=TDARK, fontweight='bold',
                bbox=dict(fc=LIGHT, ec=BORDER, lw=0.5, boxstyle='round,pad=0.1'), zorder=6)

    plt.tight_layout(pad=0.1)
    savefig('fig_13_3')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 15.1 — V-Model Testing Strategy (2600×1700 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_15_1():
    fig, ax = plt.subplots(figsize=FS['fig_15_1'], facecolor=LGRAY)
    ax.set_xlim(0, 26); ax.set_ylim(0, 17)
    ax.set_facecolor(LGRAY); ax.axis('off')
    title_bar(ax, 0, 15.8, 26, 0.9, 'V-Model Testing Strategy  —  Noversa AI', fs=6.0)

    BW, BH = 5.5, 1.1
    # Left arm (descending), right arm (ascending), center bottom
    left = [
        (1.0, 13.5, 'Requirements\nSpecification',    DEEP),
        (3.5, 11.5, 'System Design',                  DEEP),
        (6.0,  9.5, 'Architecture Design',             DEEP),
        (8.5,  7.5, 'Module Design',                   DEEP),
    ]
    right = [
        (19.5, 13.5, 'User Acceptance\nTesting (UAT)', TEAL),
        (17.0, 11.5, 'System Testing',                 TEAL),
        (14.5,  9.5, 'Integration Testing',             TEAL),
        (12.0,  7.5, 'Unit Testing',                   TEAL),
    ]
    center = (11.0, 5.5, 'Implementation\n(Code)', STEEL)

    for bx, by, lbl, col in left + right:
        ax.add_patch(FancyBboxPatch((bx, by), BW, BH,
                                    boxstyle='round,pad=0.02', fc=col, ec=DEEP, lw=1.0, zorder=2))
        ax.text(bx+BW/2, by+BH/2, lbl, ha='center', va='center',
                fontsize=4.8, fontweight='bold', color=WHITE, zorder=3, multialignment='center')

    cx, cy, lbl, col = center
    ax.add_patch(FancyBboxPatch((cx, cy), BW, BH,
                                boxstyle='round,pad=0.02', fc=col, ec=DEEP, lw=1.0, zorder=2))
    ax.text(cx+BW/2, cy+BH/2, lbl, ha='center', va='center',
            fontsize=4.8, fontweight='bold', color=WHITE, zorder=3, multialignment='center')

    # Left arm V-lines
    for i in range(len(left)-1):
        bx1,by1 = left[i][0]+BW/2, left[i][1]
        bx2,by2 = left[i+1][0]+BW/2, left[i+1][1]+BH
        ax.plot([bx1,bx2],[by1,by2], color=DEEP, lw=1.5, zorder=1)
    # Connect left bottom to center
    bx1,by1 = left[-1][0]+BW/2, left[-1][1]
    ax.plot([bx1, cx+BW/2],[by1, cy+BH], color=DEEP, lw=1.5, zorder=1)
    # Connect center to right bottom
    rx0,ry0 = right[-1][0]+BW/2, right[-1][1]
    ax.plot([cx+BW/2, rx0],[cy+BH, ry0], color=TEAL, lw=1.5, zorder=1)
    # Right arm V-lines
    for i in range(len(right)-2, -1, -1):
        bx1,by1 = right[i+1][0]+BW/2, right[i+1][1]+BH
        bx2,by2 = right[i][0]+BW/2, right[i][1]
        ax.plot([bx1,bx2],[by1,by2], color=TEAL, lw=1.5, zorder=1)

    # AMBER dashed arrows linking left↔right phases
    pairs = list(zip(left, right))
    labels = ['UAT validates requirements', 'System tests validate design',
              'Integration tests validate architecture', 'Unit tests validate modules']
    for (lbx,lby,_,__), (rbx,rby,_,__), lbl in zip(left, right, labels):
        lx_mid = lbx + BW
        rx_mid = rbx
        ax.annotate('', xy=(rx_mid, rby+BH/2), xytext=(lx_mid, lby+BH/2),
                    arrowprops=dict(arrowstyle='<->', color=AMBER, lw=1.0,
                                   linestyle='dashed'), zorder=4)
        mx = (lx_mid + rx_mid) / 2
        ax.text(mx, lby+BH/2+0.2, lbl, ha='center', va='bottom', fontsize=3.4,
                color=AMBER, fontweight='bold', zorder=5,
                bbox=dict(fc=WHITE, ec='none', alpha=0.85, pad=0.3, boxstyle='round,pad=0.1'))

    # Legend
    lx, ly = 0.3, 0.5
    ax.add_patch(FancyBboxPatch((lx, ly), 10.0, 1.6,
                                boxstyle='round,pad=0.04', fc=WHITE, ec=BORDER, lw=0.8, zorder=4))
    ax.text(lx+0.2, ly+1.35, 'Legend:', fontsize=4.0, fontweight='bold', color=TDARK, zorder=5)
    ax.add_patch(FancyBboxPatch((lx+0.2, ly+0.75), 2.5, 0.45,
                                boxstyle='round,pad=0.02', fc=DEEP, ec=DEEP, lw=0.5, zorder=5))
    ax.text(lx+1.45, ly+0.975, 'Development phase', fontsize=3.5, ha='center', va='center',
            color=WHITE, zorder=6)
    ax.add_patch(FancyBboxPatch((lx+3.2, ly+0.75), 2.5, 0.45,
                                boxstyle='round,pad=0.02', fc=TEAL, ec=TEAL, lw=0.5, zorder=5))
    ax.text(lx+4.45, ly+0.975, 'Testing phase', fontsize=3.5, ha='center', va='center',
            color=WHITE, zorder=6)
    ax.annotate('', xy=(lx+8.2, ly+0.975), xytext=(lx+6.5, ly+0.975),
                arrowprops=dict(arrowstyle='<->', color=AMBER, lw=1.0, linestyle='dashed'), zorder=5)
    ax.text(lx+8.4, ly+0.975, '= Validation link', fontsize=3.5, va='center', color=AMBER, zorder=6)
    ax.text(lx+0.2, ly+0.3, f'Left arm: Development  |  Right arm: Testing  |  Base: Implementation',
            fontsize=3.5, color=TMID, zorder=5)

    plt.tight_layout(pad=0.1)
    savefig('fig_15_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 16.1 — System Performance Metrics vs. NFR Targets (2600×1500 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_16_1():
    import matplotlib.ticker as ticker

    metrics  = ['AI Intent Latency\n(NFR-1)', 'PDF Processing\n(NFR-2)',
                'KaTeX Preview\n(NFR-3)', 'SSE First Byte\n(NFR-4)',
                'Pebble Response\n(NFR-5)', 'Error Rate @100u\n(NFR-6)']
    targets  = [3.0, 30.0, 2.0, 1.0, 4.0, 5.0]
    units    = ['s', 's', 's', 's', 's', '%']

    fig, axes = plt.subplots(figsize=FS['fig_16_1'], facecolor=LGRAY)
    fig.patch.set_facecolor(LGRAY)

    # Reserve top for title bar drawn manually
    gs = fig.add_gridspec(1, 1, left=0.28, right=0.92, top=0.82, bottom=0.12)
    ax_chart = fig.add_subplot(gs[0, 0])
    ax_chart.set_facecolor(LGRAY)

    y_pos = list(range(len(metrics)))
    bars = ax_chart.barh(y_pos, targets, color=STEEL, height=0.55, zorder=3)

    ax_chart.set_yticks(y_pos)
    ax_chart.set_yticklabels(metrics, fontsize=7.5, color=TDARK)
    ax_chart.set_xlabel('NFR Target Value', fontsize=8.0, color=TDARK)
    ax_chart.tick_params(axis='x', labelsize=7.5, colors=TDARK)
    ax_chart.spines[['top','right','left']].set_visible(False)
    ax_chart.spines['bottom'].set_color(BORDER)
    ax_chart.set_facecolor(LGRAY)
    ax_chart.xaxis.grid(True, color=BORDER, ls='--', lw=0.7, zorder=0)
    ax_chart.set_axisbelow(True)

    for bar, t, u in zip(bars, targets, units):
        x = bar.get_width()
        ax_chart.text(x + 0.3, bar.get_y()+bar.get_height()/2,
                      f'< {t} {u}  ✓ Target defined',
                      va='center', fontsize=7.0, color=TEAL, fontweight='bold')

    # Manual title bar at top
    fig.text(0.5, 0.93, 'System Performance Metrics  —  NFR Targets',
             ha='center', va='center', fontsize=12, fontweight='bold',
             color=WHITE,
             bbox=dict(fc=DEEP, boxstyle='round,pad=0.4', lw=0))

    plt.savefig(f'{OUT}/fig_16_1.png', dpi=DPI, facecolor=LGRAY)
    plt.close()
    from PIL import Image
    px = Image.open(f'{OUT}/fig_16_1.png').size
    print(f'  ✓ fig_16_1.png  {px[0]}×{px[1]} px @ {DPI} DPI')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 16.2 — Before vs. After Workflow Comparison (3200×2000 px) — IMPROVED
# Spec: ≥9 pt all text, full-canvas layout, bold title bar, h=0.45
# ══════════════════════════════════════════════════════════════════════════════
def fig_16_2():
    tasks     = ['Compress PDF', 'OCR Arabic PDF→Word', 'Merge 5 PDFs',
                 'LaTeX→Word (equations)', 'Plan study (ADHD)', 'Summarize 20-page PDF']
    manual_t  = [8, 25, 15, 45, 40, 60]
    noversa_t = [2,  4,  3,  2,  5,  3]
    improve   = ['75%', '84%', '80%', '96%', '87%', '95%']

    fig = plt.figure(figsize=FS['fig_16_2'], facecolor=LGRAY)
    fig.patch.set_facecolor(LGRAY)

    gs = fig.add_gridspec(1, 1, left=0.22, right=0.88, top=0.84, bottom=0.12)
    ax = fig.add_subplot(gs[0, 0])
    ax.set_facecolor(LGRAY)

    n = len(tasks)
    y = np.arange(n)
    h = 0.45

    ax.barh(y + h/2, manual_t,  height=h, color=DEEP,  label='Manual process',  zorder=3,
            edgecolor=WHITE, linewidth=0.5)
    ax.barh(y - h/2, noversa_t, height=h, color=TEAL,  label='Noversa AI',       zorder=3,
            edgecolor=WHITE, linewidth=0.5)

    ax.set_yticks(y)
    ax.set_yticklabels(tasks, fontsize=10.0, color=TDARK)
    ax.set_xlabel('Time (minutes)', fontsize=10.5, color=TDARK, labelpad=8)
    ax.tick_params(axis='x', labelsize=9.5, colors=TDARK)
    ax.tick_params(axis='y', length=0)
    ax.spines[['top', 'right', 'left']].set_visible(False)
    ax.spines['bottom'].set_color(BORDER)
    ax.xaxis.grid(True, color=BORDER, ls='--', lw=0.8, zorder=0)
    ax.set_axisbelow(True)
    leg = ax.legend(fontsize=10.0, loc='lower right', framealpha=0.95,
                    edgecolor=BORDER, handlelength=1.4)

    # Value labels inside bars
    for i, (m, nv) in enumerate(zip(manual_t, noversa_t)):
        ax.text(m / 2, i + h / 2, f'{m} min', va='center', ha='center',
                fontsize=9.0, color=WHITE, fontweight='bold', zorder=5)
        ax.text(nv / 2 + 0.2, i - h / 2, f'{nv} min', va='center', ha='center',
                fontsize=9.0, color=WHITE, fontweight='bold', zorder=5)

    # Improvement % labels on the right
    xmax_global = max(manual_t) + 2.0
    ax.set_xlim(left=0, right=xmax_global + 8)
    for i, imp in enumerate(improve):
        ax.add_patch(FancyBboxPatch((xmax_global, i - 0.32), 5.5, 0.64,
                                    boxstyle='round,pad=0.04',
                                    fc=AMBER, ec='none', lw=0, zorder=4))
        ax.text(xmax_global + 2.75, i, imp, va='center', ha='center',
                fontsize=10.5, color=WHITE, fontweight='bold', zorder=5)

    # Column header for improvement
    ax.text(xmax_global + 2.75, n - 0.05, 'Time Saved', va='bottom', ha='center',
            fontsize=9.5, color=TMID, fontweight='bold')

    # Title bar using fig.text with background
    title_bar_ax = fig.add_axes([0.02, 0.90, 0.96, 0.07])
    title_bar_ax.set_xlim(0, 1)
    title_bar_ax.set_ylim(0, 1)
    title_bar_ax.axis('off')
    title_bar_ax.add_patch(FancyBboxPatch((0, 0), 1, 1,
                                           boxstyle='round,pad=0.02',
                                           fc=DEEP, ec='none', lw=0,
                                           transform=title_bar_ax.transData, zorder=2))
    title_bar_ax.text(0.5, 0.5,
                      'Workflow Time Comparison: Before vs. After Noversa AI  —  Six Representative Tasks',
                      ha='center', va='center', fontsize=12.5, fontweight='bold',
                      color=WHITE, zorder=3)

    plt.savefig(f'{OUT}/fig_16_2.png', dpi=DPI, facecolor=LGRAY)
    plt.close()
    from PIL import Image
    px = Image.open(f'{OUT}/fig_16_2.png').size
    print(f'  ✓ fig_16_2.png  {px[0]}×{px[1]} px @ {DPI} DPI')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 16.3 — AI Intent Detection Accuracy by Category (2600×1700 px)
# ══════════════════════════════════════════════════════════════════════════════
def fig_16_3():
    cats = ['Compress PDF', 'Merge PDF', 'Split/Extract pages',
            'PDF → Word (OCR)', 'OCR (Arabic)', 'Protect/Unlock PDF',
            'Watermark PDF', 'Rotate pages', 'Image → PDF', 'Office → PDF']
    acc  = [98, 97, 96, 95, 94, 96, 95, 97, 93, 96]

    fig = plt.figure(figsize=FS['fig_16_3'], facecolor=LGRAY)
    fig.patch.set_facecolor(LGRAY)

    gs = fig.add_gridspec(1, 1, left=0.25, right=0.90, top=0.82, bottom=0.1)
    ax_chart = fig.add_subplot(gs[0, 0])
    ax_chart.set_facecolor(LGRAY)

    y_pos = list(range(len(cats)))
    ax_chart.barh(y_pos, acc, color=STEEL, height=0.55, zorder=3)
    ax_chart.axvline(x=94.1, color=AMBER, lw=1.5, ls='dashed', zorder=4)
    ax_chart.text(94.1+0.3, len(cats)-0.3, '94.1%\nOverall',
                  fontsize=7.5, color=AMBER, fontweight='bold', va='top')

    ax_chart.set_yticks(y_pos)
    ax_chart.set_yticklabels(cats, fontsize=7.5, color=TDARK)
    ax_chart.set_xlabel('Accuracy (%)', fontsize=8.0, color=TDARK)
    ax_chart.set_xlim(0, 104)
    ax_chart.tick_params(axis='x', labelsize=7.5, colors=TDARK)
    ax_chart.spines[['top','right','left']].set_visible(False)
    ax_chart.spines['bottom'].set_color(BORDER)
    ax_chart.xaxis.grid(True, color=BORDER, ls='--', lw=0.7, zorder=0)
    ax_chart.set_axisbelow(True)

    for i, a in enumerate(acc):
        ax_chart.text(a + 0.2, i, f'{a}%', va='center', fontsize=7.0,
                      color=TEAL, fontweight='bold')

    fig.text(0.5, 0.92, 'AI Intent Detection Accuracy by Tool Category',
             ha='center', va='center', fontsize=11, fontweight='bold',
             color=WHITE,
             bbox=dict(fc=DEEP, boxstyle='round,pad=0.4', lw=0))

    plt.savefig(f'{OUT}/fig_16_3.png', dpi=DPI, facecolor=LGRAY)
    plt.close()
    from PIL import Image
    px = Image.open(f'{OUT}/fig_16_3.png').size
    print(f'  ✓ fig_16_3.png  {px[0]}×{px[1]} px @ {DPI} DPI')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 1.1 — Three-Module Unified Architecture (2600×1600 px)
# Spec: 3-column layout (Chat/LaTeX/CalmFlow) + shared infra row at bottom
# ══════════════════════════════════════════════════════════════════════════════
def fig_1_1():
    fig, ax = plt.subplots(figsize=FS['fig_1_1'], facecolor=LGRAY)
    ax.set_xlim(0, 26)
    ax.set_ylim(0, 16)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0.25, 14.55, 25.5, 1.1,
              'Noversa AI Platform — Three-Module Unified Architecture', fs=8.0)

    # Three module columns: (x0, x1, header_color, module_name, subtitle, features)
    COLS = [
        (0.3, 8.6, DEEP, '#2563eb',
         'Noversa Chat',
         'AI-Guided Document Processing',
         ['[TOOL_READY] Protocol',
          '45+ PDF / Document Tools',
          'SSE Streaming Responses',
          'Multi-language NLP (4 langs)',
          'Async Job Tracking',
          '24-hr Auto-delete Privacy']),
        (8.9, 17.2, PURPLE, '#7c3aed',
         'Noversa LaTeX',
         'Real-Time Scientific Collaboration',
         ['Monaco Editor + KaTeX',
          'Yjs CRDT Real-Time Sync',
          'OMML Equation Export',
          'NovaTeX AI Assistant',
          'MathML → OMML Pipeline',
          'Word-editable Equations']),
        (17.5, 25.8, TEAL, '#0d9488',
         'Noversa CalmFlow',
         'Neurodiverse Cognitive Support',
         ['Pebble AI Companion',
          'Goal Decomposition Engine',
          'Focus Timer + Animations',
          'TTS Read-Aloud (OpenAI)',
          'Bionic Reading Mode',
          '7 Adaptive Colour Themes']),
    ]

    for x0, x1, hdr_col, light_col, name, sub, feats in COLS:
        w = x1 - x0
        # Header strip
        ax.add_patch(FancyBboxPatch((x0, 11.6), w, 2.7,
                                    boxstyle='round,pad=0.04',
                                    fc=hdr_col, ec=hdr_col, lw=0, zorder=2))
        ax.text(x0 + w/2, 13.15, name,
                ha='center', va='center', fontsize=7.5, fontweight='bold',
                color=WHITE, zorder=3)
        ax.text(x0 + w/2, 12.2, sub,
                ha='center', va='center', fontsize=5.2, color=WHITE,
                alpha=0.88, zorder=3, multialignment='center')
        # Body panel
        ax.add_patch(FancyBboxPatch((x0, 3.4), w, 8.1,
                                    boxstyle='round,pad=0.04',
                                    fc=LIGHT, ec=hdr_col, lw=1.5, zorder=2))
        for j, feat in enumerate(feats):
            fy = 10.7 - j * 1.2
            ax.add_patch(FancyBboxPatch((x0 + 0.3, fy - 0.32), w - 0.6, 0.78,
                                        boxstyle='round,pad=0.03',
                                        fc=hdr_col, ec='none', lw=0, zorder=3,
                                        alpha=0.18))
            ax.add_patch(plt.Rectangle((x0 + 0.3, fy - 0.28), 0.13, 0.70,
                                        fc=hdr_col, ec='none', zorder=4))
            ax.text(x0 + 0.58, fy + 0.08, feat,
                    ha='left', va='center', fontsize=5.5,
                    color=TDARK, fontweight='bold', zorder=4)
        # Arrow down to shared infra
        ax.annotate('', xy=(x0 + w/2, 3.1), xytext=(x0 + w/2, 3.4),
                    arrowprops=dict(arrowstyle='->', color=BORDER, lw=1.8), zorder=5)

    # Shared infrastructure base
    ax.add_patch(FancyBboxPatch((0.3, 0.3), 25.5, 2.7,
                                boxstyle='round,pad=0.05',
                                fc=DEEP, ec=DEEP, lw=0, zorder=2))
    ax.text(13, 2.66, 'Shared Infrastructure', ha='center', va='center',
            fontsize=6.5, fontweight='bold', color=WHITE, alpha=0.75, zorder=3)

    infra = [
        (3.0,  'React 18 + Vite\n+ Tailwind CSS',    STEEL),
        (9.2,  'Express 5 + Node.js 24\n+ Drizzle ORM', '#1d4ed8'),
        (15.5, 'PostgreSQL\n+ Session Store',          TEAL),
        (21.8, 'OpenAI GPT-4o\nAI Integration',        PURPLE),
    ]
    for cx, lbl, col in infra:
        ax.add_patch(FancyBboxPatch((cx - 2.7, 0.55), 5.4, 1.8,
                                    boxstyle='round,pad=0.04',
                                    fc=col, ec=WHITE, lw=0.9, zorder=3))
        ax.text(cx, 1.45, lbl, ha='center', va='center',
                fontsize=5.5, fontweight='bold', color=WHITE,
                zorder=4, multialignment='center')

    plt.tight_layout(pad=0.15)
    savefig('fig_1_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 4.1 — Project Schedule Gantt Chart (2600×1300 px)
# Spec: 6 phases Jan–Sep 2025 with overlaps; each phase distinct color
# ══════════════════════════════════════════════════════════════════════════════
def fig_4_1():
    fig, ax = plt.subplots(figsize=FS['fig_4_1'], facecolor=LGRAY)
    ax.set_xlim(-0.6, 10.5)
    ax.set_ylim(-1.2, 7.8)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, -0.5, 7.05, 10.9, 0.65,
              'Project Schedule — Gantt Chart  (January – September 2025)', fs=6.5)

    # (row, phase_name, start_month, duration_months, color, deliverables)
    phases = [
        (6, 'Planning',       0, 2, DEEP,     'Project Charter · Risk Register · Feasibility Study'),
        (5, 'Analysis',       1, 2, STEEL,    'Stakeholder Analysis · FR/NFR · IEEE SRS'),
        (4, 'Design',         2, 3, PURPLE,   'Architecture · ER Diagram · OpenAPI Spec · Wireframes'),
        (3, 'Implementation', 3, 4, TEAL,     '5 Sprints · React 18 · Express 5 · AI Integration'),
        (2, 'Testing',        5, 3, AMBER,    'Unit · Integration · Load · UAT · AI Accuracy'),
        (1, 'Deployment',     6, 3, '#059669', 'CI/CD · Hosting · Monitoring · Documentation'),
    ]
    BAR_H = 0.52

    for row, name, start, dur, color, deliv in phases:
        y0 = row - BAR_H / 2
        ax.add_patch(FancyBboxPatch((start, y0), dur, BAR_H,
                                    boxstyle='round,pad=0.02',
                                    fc=color, ec=WHITE, lw=0.9, zorder=3))
        # Phase name centred in bar (≥5.5 pt)
        ax.text(start + dur/2, row, name,
                ha='center', va='center', fontsize=5.5, fontweight='bold',
                color=WHITE, zorder=4)
        # Row label on left (≥5.5 pt)
        ax.text(-0.5, row, name, ha='right', va='center',
                fontsize=5.5, fontweight='bold', color=color)

    # Month grid lines and labels
    months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep']
    for i, m in enumerate(months):
        ax.axvline(i, ymin=0.10, ymax=0.93, color=BORDER, lw=0.9,
                   ls='--', alpha=0.7, zorder=1)
        ax.text(i + 0.5, -0.65, m, ha='center', va='center',
                fontsize=5.8, fontweight='bold', color=TDARK)
    ax.axvline(9, ymin=0.10, ymax=0.93, color=BORDER, lw=0.9,
               ls='--', alpha=0.7, zorder=1)

    # Overlap shading (no tiny text)
    for ox, ow in [(1, 1), (5, 1)]:
        ax.add_patch(plt.Rectangle((ox, 0.55), ow, 6.2,
                                   fc=AMBER, alpha=0.08, zorder=1))

    # Legend box (≥5.5 pt for all items)
    ax.add_patch(FancyBboxPatch((7.6, 4.5), 2.8, 2.4,
                                boxstyle='round,pad=0.05',
                                fc=WHITE, ec=BORDER, lw=0.8, zorder=4))
    ax.text(9.0, 6.65, 'Phase Legend', fontsize=5.5, fontweight='bold',
            color=TDARK, ha='center', zorder=5)
    for i, (_, nm, _, _, col, _) in enumerate(phases):
        lx, ly = 7.75, 6.2 - i * 0.36
        ax.add_patch(plt.Rectangle((lx, ly - 0.10), 0.24, 0.20,
                                   fc=col, ec='none', zorder=5))
        ax.text(lx + 0.38, ly, nm, fontsize=5.5, color=TDARK,
                va='center', fontweight='bold', zorder=5)

    plt.tight_layout(pad=0.15)
    savefig('fig_4_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 5.2 — Requirements Engineering Process (1950×1800 px)
# Spec: 5-stage cyclical pentagon; Elicitation→Analysis→Specification→
#       Validation→Management→(back); curved arrows; center = IEEE 1220-1998
# ══════════════════════════════════════════════════════════════════════════════
def fig_5_2():
    fig, ax = plt.subplots(figsize=FS['fig_5_2'], facecolor=LGRAY)
    ax.set_xlim(-7.5, 7.5)
    ax.set_ylim(-7.0, 8.0)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, -7.5, 6.85, 15.0, 0.85,
              'Requirements Engineering Process  —  IEEE 1220-1998  (Five Iterative Stages)', fs=6.5)

    # Stages at pentagon vertices: top → clockwise
    # angles: 90, 18, 306, 234, 162
    STAGE_ANGLES = [90, 18, 306, 234, 162]
    stages = [
        (STAGE_ANGLES[0], DEEP,   'Elicitation',
         'Stakeholder interviews\nUser story workshops\nCompetitor analysis'),
        (STAGE_ANGLES[1], STEEL,  'Analysis',
         'Conflict resolution\nPrioritisation\nFeasibility check'),
        (STAGE_ANGLES[2], TEAL,   'Specification',
         'IEEE FR/NFR IDs\nFormal documentation\nZod schema mapping'),
        (STAGE_ANGLES[3], PURPLE, 'Validation',
         'Prototype reviews\nSupervisor approval\nUser feedback loops'),
        (STAGE_ANGLES[4], AMBER,  'Management',
         'Change tracking\nSprint backlog\nVersion control'),
    ]

    R = 4.2    # radius to stage centres
    BW, BH = 3.4, 1.85

    positions = []
    for angle, color, name, details in stages:
        rad = np.radians(angle)
        cx = R * np.cos(rad)
        cy = R * np.sin(rad)
        positions.append((cx, cy))

        # Header bar
        ax.add_patch(FancyBboxPatch((cx - BW/2, cy + 0.04), BW, 0.80,
                                    boxstyle='round,pad=0.03',
                                    fc=color, ec=color, lw=0, zorder=3))
        ax.text(cx, cy + 0.44, name, ha='center', va='center',
                fontsize=6.5, fontweight='bold', color=WHITE, zorder=4)
        # Detail body
        ax.add_patch(FancyBboxPatch((cx - BW/2, cy - BH + 0.04), BW, BH - 0.08,
                                    boxstyle='round,pad=0.03',
                                    fc=LIGHT, ec=color, lw=1.3, zorder=3))
        ax.text(cx, cy - BH/2 + 0.04, details, ha='center', va='center',
                fontsize=5.5, color=TDARK, zorder=4, multialignment='center')

    # Curved arrows clockwise between stage centres (head of box → next box)
    for i in range(len(stages)):
        x1, y1 = positions[i]
        x2, y2 = positions[(i + 1) % len(stages)]
        # Aim arrow from top-right of source box to top-left of dest box
        ax.annotate('', xy=(x2, y2 + 0.40), xytext=(x1, y1 + 0.40),
                    arrowprops=dict(arrowstyle='->', color=STEEL,
                                    lw=1.6, connectionstyle='arc3,rad=-0.28'),
                    zorder=5)

    # Center circle
    ax.add_patch(plt.Circle((0, 0), 1.55, fc=WHITE, ec=DEEP, lw=1.8, zorder=2))
    ax.text(0, 0.38, 'IEEE', ha='center', va='center',
            fontsize=7.5, fontweight='bold', color=DEEP, zorder=3)
    ax.text(0, -0.15, '1220-1998', ha='center', va='center',
            fontsize=5.5, color=STEEL, fontweight='bold', zorder=3)
    ax.text(0, -0.68, 'Iterative', ha='center', va='center',
            fontsize=5.5, color=TMID, style='italic', zorder=3)

    plt.tight_layout(pad=0.15)
    savefig('fig_5_2')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 6.1 — Five-Layer System Architecture (1950×1900 px)
# Spec: 5 horizontal bands stacked top-to-bottom with vertical arrows between;
#       left label bar + right component boxes per layer
# ══════════════════════════════════════════════════════════════════════════════
def fig_6_1():
    fig, ax = plt.subplots(figsize=FS['fig_6_1'], facecolor=LGRAY)
    ax.set_xlim(0, 13)
    ax.set_ylim(0, 19)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, 0.1, 17.55, 12.8, 1.1,
              '5-Layer System Architecture  —  Noversa AI Platform', fs=6.8)

    # (y_bottom, height, color, layer_name, subtitle, component_list)
    layers = [
        (14.3, 2.9, STEEL,  'Layer 1\nPresentation',
         'React 18 + Vite + Tailwind CSS',
         ['React 18 SPA', 'Vite + TypeScript', 'Tailwind CSS', 'Framer Motion', 'shadcn/ui']),
        (10.8, 3.1, DEEP,   'Layer 2\nAPI Gateway',
         'Express 5 + Node.js 24 + Drizzle ORM',
         ['Express 5 Router', 'Zod Validation', 'Session Auth', 'Drizzle ORM', 'OpenAPI Spec']),
        (6.8,  3.6, PURPLE, 'Layer 3\nService Layer',
         'Auth · File+PDF · AI Chat · LaTeX+Yjs · CalmFlow',
         ['Auth Service', 'File+PDF Service', 'AI Chat Service', 'LaTeX+Yjs', 'CalmFlow Svc']),
        (3.8,  2.7, AMBER,  'Layer 4\nAI Orchestration',
         'OpenAI GPT-4o + [TOOL_READY] Protocol',
         ['Intent Classifier', 'DECISION TABLE', 'Context Manager', 'SSE Stream', 'TTS API']),
        (0.6,  2.9, TEAL,   'Layer 5\nData Layer',
         'PostgreSQL + Local Disk Storage',
         ['PostgreSQL DB', 'Drizzle Schema', 'Session Store', 'uploads/ Disk', '24-hr Cleanup']),
    ]

    for yb, lh, color, lname, sub, comps in layers:
        # Full-width panel background
        ax.add_patch(FancyBboxPatch((0.2, yb), 12.6, lh,
                                    boxstyle='round,pad=0.05',
                                    fc=LIGHT, ec=color, lw=1.5, zorder=2))
        # Left label column
        ax.add_patch(FancyBboxPatch((0.2, yb), 2.6, lh,
                                    boxstyle='round,pad=0.05',
                                    fc=color, ec=color, lw=0, zorder=3))
        ax.text(1.5, yb + lh/2, lname,
                ha='center', va='center', fontsize=5.5, fontweight='bold',
                color=WHITE, zorder=4, multialignment='center')
        # Component boxes (5 across)
        bw, bh = 1.73, 0.82
        gap = 0.14
        total_w = len(comps) * bw + (len(comps) - 1) * gap
        sx = 3.1 + (12.6 - 3.1 - total_w) / 2
        for j, comp in enumerate(comps):
            bx = sx + j * (bw + gap)
            by = yb + (lh - bh) / 2
            ax.add_patch(FancyBboxPatch((bx, by), bw, bh,
                                        boxstyle='round,pad=0.03',
                                        fc=color, ec=WHITE, lw=0.7, zorder=4))
            ax.text(bx + bw/2, by + bh/2, comp,
                    ha='center', va='center', fontsize=5.5, fontweight='bold',
                    color=WHITE, zorder=5, multialignment='center')

    # Downward arrows between layers
    arrow_ys = [(14.3, 14.2), (10.8, 10.7), (6.8, 6.7), (3.8, 3.7)]
    for y_from, y_to in arrow_ys:
        ax.annotate('', xy=(6.5, y_to), xytext=(6.5, y_from),
                    arrowprops=dict(arrowstyle='->', color=TMID, lw=2.0), zorder=6)

    plt.tight_layout(pad=0.15)
    savefig('fig_6_1')


# ══════════════════════════════════════════════════════════════════════════════
# Figure 6.8 — Security Architecture: Defense in Depth (1950×1950 px)
# Spec: Concentric rings — outer HTTPS/TLS, Auth/RBAC, Session/Rate, Data ORM
# ══════════════════════════════════════════════════════════════════════════════
def fig_6_8():
    fig, ax = plt.subplots(figsize=FS['fig_6_8'], facecolor=LGRAY)
    ax.set_xlim(-10, 10)
    ax.set_ylim(-10.5, 11.0)
    ax.set_facecolor(LGRAY)
    ax.axis('off')

    title_bar(ax, -10, 9.15, 20, 1.1,
              'Security Architecture — Defense in Depth  —  Noversa AI Platform', fs=7.0)

    cy = -0.5   # y-centre of circles

    # Draw rings outer → inner; inner overwrites outer creating ring effect
    ring_specs = [
        (8.5, DEEP),
        (6.2, STEEL),
        (3.9, TEAL),
        (2.1, PURPLE),
        (0.95, AMBER),
    ]
    for R, col in ring_specs:
        ax.add_patch(plt.Circle((0, cy), R, fc=col, ec=WHITE, lw=1.8, zorder=3))

    # ── Text placed at the TOP of each ring band (y > cy + R_inner) ──────────
    # Ring 1 (DEEP): band between R=6.2 and R=8.5 → mid_y = cy + 7.35
    #   At y=cy+7.35, outer circle (R=8.5) spans ±√(8.5²-7.35²) ≈ ±5.0 → plenty
    r1_my = cy + 7.35
    ax.text(0, r1_my + 0.45, 'Layer 1:  Perimeter',
            ha='center', va='center', fontsize=6.5, fontweight='bold',
            color=WHITE, zorder=5)
    ax.text(0, r1_my - 0.35, 'HTTPS / TLS 1.3',
            ha='center', va='center', fontsize=7.0, fontweight='bold',
            color=WHITE, zorder=5)
    ax.text(0, r1_my - 1.15, 'All client–server traffic encrypted in transit',
            ha='center', va='center', fontsize=5.5, color=WHITE,
            zorder=5, alpha=0.88)

    # Ring 2 (STEEL): band between R=3.9 and R=6.2 → mid_y = cy + 5.05
    r2_my = cy + 5.05
    ax.text(0, r2_my + 0.38, 'Layer 2:  Authentication & Authorization',
            ha='center', va='center', fontsize=5.5, fontweight='bold',
            color=WHITE, zorder=5)
    ax.text(0, r2_my - 0.38, 'bcrypt (12 rounds)  ·  httpOnly cookies',
            ha='center', va='center', fontsize=5.5, color=WHITE,
            zorder=5, alpha=0.9)
    ax.text(0, r2_my - 1.05, 'Zod validation  ·  RBAC middleware',
            ha='center', va='center', fontsize=5.5, color=WHITE,
            zorder=5, alpha=0.9)

    # Ring 3 (TEAL): band between R=2.1 and R=3.9 → mid_y = cy + 3.0
    r3_my = cy + 3.0
    ax.text(0, r3_my + 0.35, 'Layer 3:  Session & Rate Control',
            ha='center', va='center', fontsize=5.5, fontweight='bold',
            color=WHITE, zorder=5)
    ax.text(0, r3_my - 0.40, 'Session expiry · Rate limiting · CSRF',
            ha='center', va='center', fontsize=5.5, color=WHITE,
            zorder=5, alpha=0.9)

    # Ring 4 (PURPLE): band between R=0.95 and R=2.1 → mid_y = cy + 1.525
    r4_my = cy + 1.52
    ax.text(0, r4_my + 0.28, 'Layer 4:  Data Security',
            ha='center', va='center', fontsize=5.5, fontweight='bold',
            color=WHITE, zorder=5)
    ax.text(0, r4_my - 0.35, 'ORM · Per-user access',
            ha='center', va='center', fontsize=5.5, color=WHITE,
            zorder=5, alpha=0.9)

    # Centre circle label
    ax.text(0, cy + 0.22, 'Noversa', ha='center', va='center',
            fontsize=5.8, fontweight='bold', color=WHITE, zorder=5)
    ax.text(0, cy - 0.45, 'AI Core', ha='center', va='center',
            fontsize=5.5, color=WHITE, zorder=5, alpha=0.9)

    # ── Right-side legend labels (≥5.5 pt) ────────────────────────────────────
    bot_labels = [
        (8.5, 6.2, DEEP,   'L1: HTTPS/TLS 1.3'),
        (6.2, 3.9, STEEL,  'L2: Auth & RBAC'),
        (3.9, 2.1, TEAL,   'L3: Session Control'),
        (2.1, 0.95, PURPLE, 'L4: ORM Security'),
    ]
    for R_out, R_in, col, lbl in bot_labels:
        mid_r = (R_out + R_in) / 2
        bx = 6.8
        by = cy - mid_r * 0.82
        ax.plot([mid_r * 0.68, bx - 0.2], [cy - mid_r * 0.73, by],
                color=col, lw=0.9, alpha=0.6, zorder=4)
        ax.add_patch(FancyBboxPatch((bx, by - 0.26), 3.0, 0.52,
                                    boxstyle='round,pad=0.04',
                                    fc=col, ec=WHITE, lw=0.6, zorder=5))
        ax.text(bx + 1.5, by, lbl, ha='center', va='center',
                fontsize=5.5, fontweight='bold', color=WHITE, zorder=6)

    plt.tight_layout(pad=0.15)
    savefig('fig_6_8')


# ══════════════════════════════════════════════════════════════════════════════
if __name__ == '__main__':
    print(f'\nGenerating 27 thesis figures at {DPI} DPI (exact canvas dimensions)...\n')
    fig_1_1()
    fig_3_2()
    fig_4_1()
    fig_5_1()
    fig_5_2()
    fig_6_1()
    fig_6_8()
    fig_7_1()
    fig_9_5()
    fig_10_1()
    fig_10_2()
    fig_10_3()
    fig_10_4()
    fig_11_1()
    fig_11_2()
    fig_11_3()
    fig_12_1()
    fig_12_2()
    fig_12_3()
    fig_13_1()
    fig_13_2()
    fig_13_3()
    fig_14_1()
    fig_15_1()
    fig_16_1()
    fig_16_2()
    fig_16_3()
    print('\n✅  All 27 figures generated in thesis-output/figures/\n')
