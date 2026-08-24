import os

p = r"fatura_app.js"
with open(p, "r", encoding="utf-8") as f:
    code = f.read()

# I will replace the function body of calculateTotals()
start_str = "function calculateTotals() {"
end_str = "function updateCharts() {"

start_index = code.find(start_str)
end_index = code.find(end_str)

if start_index != -1 and end_index != -1:
    new_func = """function calculateTotals() {
    aggregateGlobalFaturaData();

    if (faturaData.currentInvoice) {
        // Tem transações! Calcula totais a partir dos arrays
        faturaData.totalCurrent = faturaData.currentInvoice.reduce((acc, t) => acc + t.val, 0);

        faturaData.futureDebt = savedNubankParcels.reduce((acc, t) => {
            let remaining = t.parcels - t.crP;
            if(remaining > 0) return acc + (t.val * remaining);
            return acc;
        }, 0);

        faturaData.categories = {};
        faturaData.currentInvoice.forEach(t => {
            faturaData.categories[t.cat] = (faturaData.categories[t.cat] || 0) + t.val;
        });
    } else {
        // Histórico legado, já veio com totalCurrent etc injetados do BD. Fallbacks seguros:
        faturaData.totalCurrent = faturaData.totalCurrent || 0;
        faturaData.futureDebt = faturaData.futureDebt || 0;
        faturaData.categories = faturaData.categories || {};
    }

    document.getElementById('total-current').innerText = formatCurrency(faturaData.totalCurrent);
    document.getElementById('total-future').innerText = formatCurrency(faturaData.futureDebt);

    // Gestão do Limite Geral (Soma de todos os cartões)
    let totalCommitted = faturaData.totalCurrent + faturaData.futureDebt;
    let limitAvail = faturaData.cardLimit - totalCommitted;
    
    document.getElementById('label-limit-avail').innerText = `Disponível: ${formatCurrency(limitAvail)}`;
    
    let percentUsed = 0;
    if (faturaData.cardLimit > 0) percentUsed = (totalCommitted / faturaData.cardLimit) * 100;
    percentUsed = Math.min(100, Math.max(0, percentUsed));
    
    const progressBar = document.getElementById('limit-progress-bar');
    progressBar.style.width = `${percentUsed}%`;
    if (percentUsed >= 90) {
        progressBar.style.backgroundColor = styleConfig.red;
    } else if (percentUsed >= 75) {
        progressBar.style.backgroundColor = '#F59E0B'; // laranja alerta
    } else {
        progressBar.style.backgroundColor = '#F84525';
    }

    // Comparativo
    if (faturaData.previousReport) {
        let diff = faturaData.totalCurrent - faturaData.previousReport.totalCurrent;
        let pct = (faturaData.previousReport.totalCurrent > 0) ? (diff / faturaData.previousReport.totalCurrent) * 100 : 0;
        let diffEl = document.getElementById('total-diff');
        
        if (diff > 0) {
            diffEl.innerHTML = `<i class=\"ph ph-trend-up\"></i> ${formatCurrency(diff)} (+${pct.toFixed(1)}%) vs mês anterior`;
            diffEl.style.color = styleConfig.red;
            diffEl.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
        } else {
            diffEl.innerHTML = `<i class=\"ph ph-trend-down\"></i> ${formatCurrency(Math.abs(diff))} (${pct.toFixed(1)}%) vs mês anterior`;
            diffEl.style.color = styleConfig.green;
            diffEl.style.backgroundColor = 'rgba(77, 222, 128, 0.1)';
        }
    } else {
        let diffEl = document.getElementById('total-diff');
        diffEl.innerHTML = `<i class=\"ph ph-minus\"></i> Sem comparativo`;
        diffEl.style.color = styleConfig.textMuted;
        diffEl.style.backgroundColor = 'transparent';
    }
}

"""
    code = code[:start_index] + new_func + code[end_index:]
    with open(p, "w", encoding="utf-8") as f:
        f.write(code)
    print("Fixed calculateTotals")
"""
