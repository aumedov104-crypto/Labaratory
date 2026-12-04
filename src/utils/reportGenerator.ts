import { SavedExperiment } from '../types/lab';

export function downloadExperimentReport(exp: SavedExperiment) {
  const dateStr = new Date(exp.savedAt).toLocaleString('tg-TJ');
  const html = `<!doctype html>
<html lang="tg">
<head>
  <meta charset="UTF-8" />
  <title>Ҳисоботи лабораторӣ — ${exp.title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 40px auto; padding: 24px; color: #0f172a; line-height: 1.6; }
    header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 24px; }
    h1 { margin: 0 0 6px; font-size: 24px; }
    .meta { color: #475569; font-size: 13px; }
    .section { margin-bottom: 20px; padding: 14px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
    .section h2 { margin: 0 0 8px; font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; }
    .eq { font-family: ui-monospace, monospace; font-size: 16px; font-weight: 600; background: #e2e8f0; padding: 10px 14px; border-radius: 6px; }
    ul { margin: 6px 0 0; padding-left: 20px; }
  </style>
</head>
<body>
  <header>
    <h1>Ҳисоботи таҷрибаи химияи органикӣ</h1>
    <div class="meta">OrgLab 3D · Сана: ${dateStr} · Ҳарорат: ${exp.temperatureC}°C</div>
  </header>
  <div class="section">
    <h2>Номи таҷриба / реаксия</h2>
    <p><strong>${exp.title}</strong></p>
  </div>
  <div class="section">
    <h2>Муодилаи химиявӣ</h2>
    <div class="eq">${exp.equation}</div>
  </div>
  <div class="section">
    <h2>Моддаҳои ибтидоӣ</h2>
    <ul>
      ${exp.reactants.map((r) => `<li>${r.name} (${r.formula}) — ${r.amount} ${r.unit}</li>`).join('\n      ')}
    </ul>
  </div>
  <div class="section">
    <h2>Маҳсулоти ҳосилшуда</h2>
    <ul>
      ${exp.products.map((p) => `<li>${p}</li>`).join('\n      ')}
    </ul>
  </div>
  <div class="section">
    <h2>Таҷҳизоти истифодашуда</h2>
    <p>${exp.equipmentUsed.join(', ') || 'Зарфи лабораторӣ'}</p>
  </div>
  <div class="section">
    <h2>Шарҳи илмии ҳодиса</h2>
    <p>${exp.scientificExplanation}</p>
  </div>
  <div class="section">
    <h2>Хулосаи таҷриба</h2>
    <p>${exp.conclusion}</p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `hisobot_${exp.id.slice(0, 12)}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
