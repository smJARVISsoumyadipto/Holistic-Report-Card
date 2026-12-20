# Holistic Report Card Ranker

A fast, responsive, **100% Full-Auto, client-side** web application for ranking students from scanned Indian (West Bengal) government school **Tabulation Sheets** (multiple students per page) and **Holistic Progress Report Booklets** (1 student per page). Ready to publish on GitHub Pages with zero backend server.

## How It Works

1. **Add Your Gemini API Key (BYOK):** Click the **API Key** gear button in the top-right corner and paste a free Google AI Studio API key (`gemini-2.5-flash` default, or any compatible model ID). The key is stored **only** in your browser's `localStorage` and is never hardcoded.
2. **Select PDF Layout:** Choose **Tabulation Sheet** (multiple rows per page) or **Report Card Booklet** (1 student per page).
3. **Attach PDF for Full Auto-Scan:** Each page is rendered locally to a crisp JPEG via `pdf.js` and sent directly from your browser to the Gemini Vision API to extract strict JSON:
   ```json
   [{"oldRoll": "string", "name": "string", "marks": number, "nameUncertain": boolean}]
   ```
4. **Instant Ranked Table:** Lands straight on the **Ranked Merit Table**, sorted strictly by **Marks Obtained** descending. Any row with `nameUncertain: true` or a blank/partial name is highlighted in **bold red** both on screen and in the exported PDF. All cells remain inline-editable for quick 2-second fixes.
5. **One-Click Exports:**
   - **Download Clean Ranked PDF** (`jspdf` + `jspdf-autotable`, bold-red uncertain names)
   - **Excel Workbook (`.xlsx`)** (SheetJS)
   - **CSV (`.csv`)** with UTF-8 BOM
   - **Print-Ready A4 View** (`@media print`)
   - **Session Backup & Restore (`.json`)**

## Local Development & GitHub Pages Build

```bash
npm install
npm run dev
npm run build
```

Deploy the generated `dist/` folder directly to GitHub Pages (Vite is configured with `base: './'`).

## Privacy & Security Note

- No API keys or student PII are included in this repository.
- Because BYOK calls go directly from your browser to Google's Gemini API, use a personal or restricted key on a trusted device and remove it from `localStorage` when finished on a shared computer.

## License

MIT License — see [LICENSE](./LICENSE).
