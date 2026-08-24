with open(r'c:\Users\Usuario\Desktop\analise fatura\index.html', 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Inject CDN
if 'Sortable.min.js' not in text:
    text = text.replace('<script src="https://cdn.jsdelivr.net/npm/apexcharts"></script>',
                        '<script src="https://cdn.jsdelivr.net/npm/apexcharts"></script>\n  <script src="https://cdn.jsdelivr.net/npm/sortablejs@latest/Sortable.min.js"></script>')

# 2. Inject CSS
css_drag = """    .dash-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      grid-auto-rows: minmax(130px, auto);
      gap: 1rem;
      grid-auto-flow: dense;
    }

    .drag-handle {
      position: absolute;
      top: 12px;
      right: 12px;
      color: var(--text-muted);
      cursor: grab;
      font-size: 1.1rem;
      opacity: 0;
      transition: opacity 0.2s;
      z-index: 10;
    }

    .drag-handle:active {
      cursor: grabbing;
    }

    .glass-card:hover .drag-handle {
      opacity: 0.5;
    }

    .glass-card:hover .drag-handle:hover {
      opacity: 1;
    }"""

old_dash_grid = """    .dash-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      grid-auto-rows: minmax(130px, auto);
      gap: 1rem;
    }"""

text = text.replace(old_dash_grid, css_drag)

# 3. Add position relative
old_glass_card = """    .glass-card {
      background: var(--card-bg);
      border: 1px solid var(--glass-border);
      border-radius: 16px;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
    }"""
new_glass_card = """    .glass-card {
      background: var(--card-bg);
      border: 1px solid var(--glass-border);
      border-radius: 16px;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
      position: relative;
    }"""
text = text.replace(old_glass_card, new_glass_card)

# 4. Inject Handles
grip_tag = '\\n            <i class="fa-solid fa-grip drag-handle" title="Segure para reordenar"></i>'

text = text.replace('<div class="glass-card dash-metric col-span-1 row-span-1 grad-card-purple">',
                    f'<div class="glass-card dash-metric col-span-1 row-span-1 grad-card-purple" id="card-saldo">{grip_tag}')

text = text.replace('<div class="glass-card dash-metric col-span-1 row-span-1 grad-card-blue">',
                    f'<div class="glass-card dash-metric col-span-1 row-span-1 grad-card-blue" id="card-despesa">{grip_tag}')

card3 = '<div class="glass-card dash-metric col-span-1 row-span-1"\\n            style="background: linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)); border: 1px solid var(--glass-border); cursor: default;"\\n            title="Soma de todas as parcelas futuras que retornarão ao seu limite.">'
text = text.replace(card3, f'<div class="glass-card dash-metric col-span-1 row-span-1" id="card-retornar"\\n            style="background: linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)); border: 1px solid var(--glass-border); cursor: default;"\\n            title="Soma de todas as parcelas futuras que retornarão ao seu limite.">{grip_tag}')

card4 = '<div class="glass-card dash-metric col-span-1 row-span-1"\\n            style="background: linear-gradient(135deg, var(--warning), var(--primary-hover)); border: none; box-shadow: 0 10px 25px -5px rgba(248, 69, 37, 0.4); cursor: pointer;"\\n            onclick="document.getElementById(\\\'edit-renda-btn\\\').click()" title="Clique para editar valores manuais">'
text = text.replace(card4, f'<div class="glass-card dash-metric col-span-1 row-span-1" id="card-renda"\\n            style="background: linear-gradient(135deg, var(--warning), var(--primary-hover)); border: none; box-shadow: 0 10px 25px -5px rgba(248, 69, 37, 0.4); cursor: pointer;"\\n            onclick="document.getElementById(\\\'edit-renda-btn\\\').click()" title="Clique para editar valores manuais">{grip_tag}')

text = text.replace('<div class="glass-card dash-metric col-span-1 row-span-1" id="dash-card-fatura">',
                    f'<div class="glass-card dash-metric col-span-1 row-span-1" id="dash-card-fatura">{grip_tag}')

text = text.replace('<div class="glass-card chart-wrapper col-span-1 row-span-1">\\n            <h3>Despesas no Mês</h2>',
                    f'<div class="glass-card chart-wrapper col-span-1 row-span-1" id="card-donut-mes">{grip_tag}\\n            <h3>Despesas no Mês</h3>')

text = text.replace('<div class="glass-card chart-wrapper col-span-1 row-span-1">\\n            <h3>Despesas no Ano</h2>',
                    f'<div class="glass-card chart-wrapper col-span-1 row-span-1" id="card-donut-ano">{grip_tag}\\n            <h3>Despesas no Ano</h3>')

text = text.replace('<div class="glass-card dash-metric" style="grid-column: span 2; grid-row: span 2;">\\n            <h3 style="margin-bottom: 0;">Análise Mensal</h3>',
                    f'<div class="glass-card dash-metric" id="card-analise" style="grid-column: span 2; grid-row: span 2;">{grip_tag}\\n            <h3 style="margin-bottom: 0;">Análise Mensal</h3>')

card9 = '<div class="glass-card chart-wrapper col-span-1 row-span-2"\\n            style="overflow-y: hidden; display: flex; flex-direction: column;">'
text = text.replace(card9, f'<div class="glass-card chart-wrapper col-span-1 row-span-2" id="card-parcelas"\\n            style="overflow-y: hidden; display: flex; flex-direction: column;">{grip_tag}')

text = text.replace('<div class="glass-card chart-wrapper col-span-2 row-span-2">\\n            <h3>Maiores Despesas (Mês)</h2>',
                    f'<div class="glass-card chart-wrapper col-span-2 row-span-2" id="card-top-despesas">{grip_tag}\\n            <h3>Maiores Despesas (Mês)</h3>')

text = text.replace('<div class="glass-card dash-metric" style="grid-column: span 2; grid-row: span 2;">\\n            <h3 style="margin-bottom: 0;">Evolução de Patrimônio (Receita x Despesa)</h3>',
                    f'<div class="glass-card dash-metric" id="card-linha-ano" style="grid-column: span 2; grid-row: span 2;">{grip_tag}\\n            <h3 style="margin-bottom: 0;">Evolução de Patrimônio (Receita x Despesa)</h3>')

with open(r'c:\\Users\\Usuario\\Desktop\\analise fatura\\index.html', 'w', encoding='utf-8') as f:
    f.write(text)

print("HTML injection completed")
