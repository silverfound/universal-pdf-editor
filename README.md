# Universal PDF Editor

Free mobile-friendly PDF editor prototype. PDF files are processed in the browser and are not uploaded to an application backend.

## First prototype
- Open and render PDFs.
- Select text in the PDF text layer.
- Replace selected text and export a new PDF.
- Browser-rendered replacement image supports multilingual shaping, including Arabic/Urdu RTL.
- Optional user-provided TTF/OTF font.
- Page navigation and zoom.
- Basic PWA app-shell caching.

## Limitations
- Early prototype, not a complete PDF editor.
- Replacement is embedded as an image, not searchable/selectable PDF text.
- Replacements cover the selected area with white; complex backgrounds, transparency, original font extraction, and precise typography are not yet supported.
- PDF.js and pdf-lib are loaded from CDNs. Full offline editing requires bundling these libraries locally in a later phase.
- OCR, image object editing, page management, and advanced layout preservation are planned, not implemented.
- Some protected, scanned, or unusual PDFs may not work.

Enable GitHub Pages using the main branch and repository root folder to publish.

Privacy: PDF contents are handled locally in the browser. External CDN requests load the editor libraries.
