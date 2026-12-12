/**
 * Client-side printable report / PDF export.
 *
 * Builds a self-contained HTML document in a new window so the browser's
 * "Print → Save as PDF" produces a clean document without dashboard chrome.
 */
export interface PrintReportOptions {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: (string | number)[][];
  summary?: { label: string; value: string }[];
  note?: string;
}

export function printReport(options: PrintReportOptions): boolean {
  const { title, subtitle, columns, rows, summary, note } = options;
  const win = window.open('', '_blank', 'width=1000,height=1200');
  if (!win) return false;

  const escape = (value: string | number) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const head = columns.map(c => `<th>${escape(c)}</th>`).join('');
  const body = rows
    .map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`)
    .join('');
  const summaryHtml = summary?.length
    ? summary.map(s => `<div class="sum"><span>${escape(s.label)}</span><strong>${escape(s.value)}</strong></div>`).join('')
    : '';

  win.document.write(`<!doctype html><html><head><title>${escape(title)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;600;700&display=swap" rel="stylesheet" />
    <style>
      * { box-sizing: border-box; }
      body { font-family: "Kantumruy Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 28px; color: #111; }
      h1 { font-size: 20px; margin: 0 0 4px; }
      .sub { color: #666; font-size: 12px; margin: 0 0 18px; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th { text-align: left; background: #f3f4f6; border-bottom: 2px solid #e5e7eb; padding: 8px; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; }
      td { border-bottom: 1px solid #eee; padding: 7px 8px; }
      tbody tr:nth-child(even) { background: #fafafa; }
      .summary { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 10px; }
      .sum { border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px 14px; min-width: 150px; }
      .sum span { display: block; font-size: 10px; color: #666; text-transform: uppercase; letter-spacing: .05em; }
      .sum strong { font-size: 14px; font-variant-numeric: tabular-nums; }
      .note { margin-top: 16px; font-size: 10px; color: #999; }
      @media print { body { padding: 10mm; } }
    </style></head><body>
    <h1>${escape(title)}</h1>
    ${subtitle ? `<p class="sub">${escape(subtitle)}</p>` : ''}
    <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
    ${summaryHtml ? `<div class="summary">${summaryHtml}</div>` : ''}
    ${note ? `<p class="note">${escape(note)}</p>` : ''}
    </body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 500);
  return true;
}
