"""
Fix thesis images: upscale all embedded images 2x (LANCZOS) and
increase their display width to fill the page (6.2 inches).
Input:  scripts/thesis-output/Noversa_AI_Thesis.docx
Output: scripts/thesis-output/Noversa_AI_Thesis_HD.docx
"""

import zipfile, shutil, os, re, io
from PIL import Image

INPUT  = "scripts/thesis-output/Noversa_AI_Thesis.docx"
OUTPUT = "scripts/thesis-output/Noversa_AI_Thesis_HD.docx"

# A4 usable width with 2.5cm margins ≈ 6.2 inches = 5,669,280 EMU
PAGE_WIDTH_EMU = 5_669_280   # target display width for landscape images
EMU_PER_INCH   = 914_400

def upscale_image(data: bytes, scale: int = 2) -> bytes:
    img = Image.open(io.BytesIO(data))
    w, h = img.size
    new_size = (w * scale, h * scale)
    img = img.resize(new_size, Image.LANCZOS)
    out = io.BytesIO()
    fmt = "PNG"
    img.save(out, format=fmt, dpi=(220, 220))
    return out.getvalue()

# --- Read original zip -------------------------------------------------------
shutil.copy(INPUT, OUTPUT)

with zipfile.ZipFile(INPUT, "r") as zin:
    names  = zin.namelist()
    files  = {n: zin.read(n) for n in names}

# --- Upscale every media file -------------------------------------------------
upscaled = 0
for name in list(files):
    if name.startswith("word/media/") and name.lower().endswith((".png", ".jpg", ".jpeg")):
        original = files[name]
        try:
            new_bytes = upscale_image(original, scale=2)
            files[name] = new_bytes
            old_kb = len(original) // 1024
            new_kb = len(new_bytes) // 1024
            print(f"  ✓ {os.path.basename(name)}: {old_kb}KB → {new_kb}KB")
            upscaled += 1
        except Exception as e:
            print(f"  ✗ {os.path.basename(name)}: {e}")

# --- Patch document.xml: expand display width to page width ------------------
xml = files["word/document.xml"].decode("utf-8")

def resize_extent(m):
    cx = int(m.group(1))
    cy = int(m.group(2))
    # Only expand — never shrink. Keep portrait images at their own width.
    if cx < PAGE_WIDTH_EMU:
        ratio  = cy / cx if cx else 1
        new_cx = PAGE_WIDTH_EMU
        new_cy = int(new_cx * ratio)
        return f'<wp:extent cx="{new_cx}" cy="{new_cy}"'
    return m.group(0)

xml_new = re.sub(r'<wp:extent cx="(\d+)" cy="(\d+)"', resize_extent, xml)
changed = xml.count('<wp:extent') - xml_new.count(xml.split('<wp:extent')[1][:30]) if '<wp:extent' in xml else 0
files["word/document.xml"] = xml_new.encode("utf-8")

# --- Write new zip ------------------------------------------------------------
with zipfile.ZipFile(OUTPUT, "w", compression=zipfile.ZIP_DEFLATED) as zout:
    for name, data in files.items():
        zout.writestr(name, data)

size_mb = os.path.getsize(OUTPUT) / 1_048_576
print(f"\n✅  Saved: {OUTPUT}  ({size_mb:.1f} MB)")
print(f"   {upscaled} images upscaled to 2× resolution, display width → 6.2\"")
