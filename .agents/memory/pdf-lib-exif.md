---
name: pdf-lib ignores EXIF orientation
description: When embedding JPEG/PNG into PDFs via pdf-lib, the EXIF Orientation tag is ignored, so phone photos appear sideways.
---

`pdf-lib`'s `embedJpg` / `embedPng` do NOT honor the EXIF Orientation tag — JPEGs from phones (Orientation 3/6/8) appear rotated in the output PDF.

**Fix:** pre-process the buffer with `sharp(buf).rotate().toBuffer()` before embedding. `.rotate()` with no args auto-applies the EXIF orientation and strips the tag, so the embedded pixels are already upright.

**Why:** the pdf-lib repo has had this open as a long-standing limitation; the standard workaround is to normalize with sharp first. Applies to any tool here that turns an image into a PDF page (`images_to_pdf`, `merge_all_to_pdf` image branch, and any future "image → page" path).
