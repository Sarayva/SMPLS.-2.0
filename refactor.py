import os
import re

p = r"fatura_app.js"
with open(p, "r", encoding="utf-8") as f:
    code = f.read()

# 1. Update faturaData initialization
code = code.replace("let faturaData = {\n", "let faturaData = {\n    cartoes: {}, // Ex: nubank, itau\n")

# 2. Add aggregateGlobalFaturaData
agg_code = """
function aggregateGlobalFaturaData() {
    if(!faturaData.cartoes) faturaData.cartoes = {};
    if(Object.keys(faturaData.cartoes).length === 0) return; // Legacy data loaded

    faturaData.currentInvoice = [];
    faturaData.cardLimit = 0;
    
    for(let brand in faturaData.cartoes) {
        let card = faturaData.cartoes[brand];
        faturaData.currentInvoice = faturaData.currentInvoice.concat(card.transactions);
        faturaData.cardLimit += card.limit;
    }
}
"""
code = code.replace("function calculateTotals() {", agg_code + "\nfunction calculateTotals() {\n    aggregateGlobalFaturaData();\n")

# 3. Handle PDF logic
pdf_logic = """
        const fullText = allLines.join(" ");
        let ParserClass = null;
        if(window.Parsers) {
            for(let key in window.Parsers) {
                if(window.Parsers[key].match(fullText)) {
                    ParserClass = window.Parsers[key];
                    break;
                }
            }
        }
        
        if(ParserClass) {
            let result = ParserClass.parse(allLines, autoCategorize);
            faturaData.cartoes[result.brand] = result;
            aggregateGlobalFaturaData();
            calculateTotals();
            renderDynamicCards(); // Plota no Dashboard
        } else {
            console.warn("Nenhum parser correspondente encontrado.");
        }
"""
code = code.replace("parseNubankLines(allLines);", pdf_logic)

# 4. Remove definition (use lazy empty string regex since JS body can be messy)
# Actually, since it doesn't hurt to keep parseNubankLines unused, we can just leave it there or just disable calls. 
# We'll leave it as dead code for safety in case of regex failures.

# 5. Comment out legacy DOM manipulation in calculateTotals
code = code.replace("document.getElementById('dash-fatura-total').innerText", "// document.getElementById('dash-fatura-total').innerText")
code = code.replace("document.getElementById('dash-fatura-limit').innerText", "// document.getElementById('dash-fatura-limit').innerText")
code = code.replace("document.getElementById('dash-fatura-total-limit').innerText", "// document.getElementById('dash-fatura-total-limit').innerText")
code = code.replace("document.getElementById('dash-fatura-progress').style.width", "// (removed)")
code = code.replace("document.getElementById('dash-fatura-progress').style.background", "// (removed)")

# 6. Inject renderDynamicCards definition
render_code = """
window.renderDynamicCards = function() {
    const defaultLogos = {
        'nubank': 'https://upload.wikimedia.org/wikipedia/commons/f/f7/Nubank_logo_2021.svg',
        'itau': 'https://upload.wikimedia.org/wikipedia/commons/1/18/Itau_logo.svg'
    };
    
    // Always clear existing individual dynamic fatura cards from DOM and from GridStack Engine 
    if(!window.dashGrid) return;
    
    const existingCards = document.querySelectorAll('.dynamic-fatura-card');
    existingCards.forEach(card => {
        let p = card.closest('.grid-stack-item');
        if(p) window.dashGrid.removeWidget(p);
    });
    
    if(!faturaData.cartoes) return;
    for(let brand in faturaData.cartoes) {
        let card = faturaData.cartoes[brand];
        
        let cardTotal = card.transactions.reduce((acc, t) => acc + t.val, 0);
        let avail = card.limit - cardTotal; 
        
        let pct = card.limit > 0 ? Math.min(100, Math.max(0, (cardTotal / card.limit) * 100)) : 0;
        let colorObj = pct > 85 ? 'var(--accent-red)' : (pct > 65 ? 'var(--warning)' : 'var(--success)');
        
        let logo = window.Parsers && window.Parsers[brand] ? window.Parsers[brand].logoUrl : defaultLogos[brand] || '';
        
        let el = document.createElement('div');
        el.className = 'grid-stack-item';
        el.setAttribute('gs-id', 'dash-card-' + brand);
        el.setAttribute('gs-w', '2');
        el.setAttribute('gs-h', '1');
        
        let htmlContent = `
        <div class="grid-stack-item-content glass-card dash-metric dynamic-fatura-card" id="dash-card-${brand}">
            <h3 style="display: flex; justify-content: space-between; align-items: center;">
                <img src="${logo}" style="height: 18px; max-width: 60px;" alt="${brand}">
                <span style="font-size: 10px; padding: 2px 6px; background: var(--glass-border); border-radius: 4px; font-weight: normal;">Teto:
                R$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(card.limit)}</span>
            </h3>
            <h2 class="despesa-color" style="margin-top:8px;">${window.formatCurrency ? window.formatCurrency(cardTotal) : 'R$ '+cardTotal}</h2>
            <div style="font-size: 13px; color: var(--text-muted); margin-top: 5px; font-weight: 500;">
              Disponível: <span style="font-family: inherit; color: ${avail > 0 ? 'var(--success)' : 'var(--accent-red)'};">R$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(avail)}</span>
            </div>
            <div style="width: 100%; height: 6px; background: var(--glass-border); border-radius: 4px; margin-top: 10px; overflow: hidden;" title="Comprometimento Parcial">
                <div style="height: 100%; background: ${colorObj}; width: ${pct}%; border-radius: 4px; transition: width 0.7s, background 0.7s;"></div>
            </div>
        </div>
        `;
        
        el.innerHTML = htmlContent;
        window.dashGrid.addWidget(el);
    }
}
"""
code = code + "\n" + render_code

with open(p, "w", encoding="utf-8") as f:
    f.write(code)

print("done")
