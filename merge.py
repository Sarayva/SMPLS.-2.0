import re

with open('fatura_index.html', 'r', encoding='utf-8') as f:
    fatura_content = f.read()

with open('index.html', 'r', encoding='utf-8') as f:
    smpls_content = f.read()

# 1. Extrair os <script> essenciais do Fatura (PDF.js, Chart.js, Phosphor)
scripts_para_injetar = """
  <!-- dependencias do leitor de fatura -->
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
  <script>pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';</script>
  <script src="https://unpkg.com/@phosphor-icons/web"></script>
  <link rel="stylesheet" href="fatura_style.css">
"""
smpls_content = smpls_content.replace('</head>', scripts_para_injetar + '\n</head>')

# 2. Injetar a aba no menu lateral do SMPLS
aba_fatura = """
        <hr style="border:0; border-top: 1px solid var(--glass-border); margin: 10px 0;">
        <h3 style="font-size: 0.8rem; text-transform: uppercase; color: var(--text-muted); letter-spacing: 1px; padding: 0 10px; margin-bottom: 5px;">Módulo Cartão</h3>
        <button class="nav-tab" data-target="view-fatura"><i class="fa-solid fa-file-invoice-dollar" style="width:20px;"></i> Puxar Fatura</button>
        <button class="nav-tab" data-target="view-fatura-history"><i class="fa-solid fa-chart-pie" style="width:20px;"></i> Análise do Cartão</button>
"""
smpls_content = smpls_content.replace('<div class="months-selector">', aba_fatura + '\n      <div class="months-selector">')

# 3. Extrair os views do fatura
view_overview_match = re.search(r'(<div id="view-overview".*?</div> <!-- Fim de view-overview -->)', fatura_content, re.DOTALL)
view_future_match = re.search(r'(<div id="view-future".*?</div>\s*<!-- VIEW: HISTORY -->)', fatura_content, re.DOTALL)
view_history_match = re.search(r'(<div id="view-history".*?</div>\s*<!-- VIEW: SETTINGS -->)', fatura_content, re.DOTALL)
view_settings_match = re.search(r'(<div id="view-settings".*?</div>\s*</main>)', fatura_content, re.DOTALL)

# HTML das telas
tela_fatura_html = f"""
      <!-- Fatura View -->
      <main id="view-fatura" class="view" style="overflow-y: auto;">
        <header class="main-header">
          <div>
            <h2>Leitor de Fatura</h2>
            <p class="subtitle">Importe e integre sua fatura Nubank nas Contas Mensais</p>
          </div>
          <div class="header-actions">
             <button id="fatura-inject-btn" class="action-btn primary-btn"><i class="fa-solid fa-bolt"></i> Lançar Despesa no Mês</button>
          </div>
        </header>

        <div style="display:flex; flex-direction:column; gap: 30px;">
        {view_overview_match.group(1) if view_overview_match else ''}
        
        <hr style="border:0; border-top: 1px dashed rgba(255,255,255,0.1); margin: 0;">
        
        {view_future_match.group(1).replace('<!-- VIEW: HISTORY -->', '') if view_future_match else ''}
        
        <hr style="border:0; border-top: 1px dashed rgba(255,255,255,0.1); margin: 0;">
        {view_settings_match.group(1).replace('</main>', '') if view_settings_match else ''}
        </div>
      </main>

      <!-- Fatura History View -->
      <main id="view-fatura-history" class="view" style="overflow-y: auto;">
        <header class="main-header">
          <div>
            <h2>Análise do Cartão</h2>
            <p class="subtitle">Histórico e evolução das suas faturas consolidadas</p>
          </div>
        </header>
        <div style="margin-top: 20px;">
        {view_history_match.group(1).replace('<!-- VIEW: SETTINGS -->', '') if view_history_match else ''}
        </div>
      </main>
"""

# Limpar classes da fatura
tela_fatura_html = tela_fatura_html.replace('glass-panel', 'glass-card')
tela_fatura_html =tela_fatura_html.replace('class="view-section active"', '')
tela_fatura_html =tela_fatura_html.replace('class="view-section"', '')
tela_fatura_html =tela_fatura_html.replace('style="display: none;"', '')

# Esconder top headers antigos do fatura (ja que criamos novos pro SMPLS)
tela_fatura_html =tela_fatura_html.replace('<header class="top-header">', '<header class="top-header" style="display:none;">')

# Injetar HTML no index de saida
smpls_content = smpls_content.replace('    </div>\n  </div>\n\n  <!-- Modals -->', tela_fatura_html + '\n    </div>\n  </div>\n\n  <!-- Modals -->')

# Injetar o JS da fatura
smpls_content = smpls_content.replace('</body>', '<script src="fatura_app.js"></script>\n</body>')

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(smpls_content)
