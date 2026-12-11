(function() {
let faturaData = {
    cartoes: {}, // Ex: nubank, itau
    currentInvoice: [],
    previousReport: null,
    categories: {},
    futureDebt: 0,
    totalCurrent: 0,
    periodoInfo: null,
    cardLimit: 0
};
window.faturaData = faturaData;

let filterState = {
    search: '',
    category: 'ALL'
};

let customCategoryDB = {};
const styleConfig = {
    primary: '#F84525',
    secondary: '#F3C033',
    green: '#4DDE80',
    red: '#ef4444',
    background: '#121418',
    textMain: '#8b949e',
    textMuted: '#94A3B8'
};

const AVAILABLE_CATEGORIES = [
    'Alimentação', 'Transporte', 'Combustível', 'Mercado', 'Assinaturas / Serv.', 
    'Saúde & Bem-estar', 'Compras Online', 'Lazer', 'Casa', 'Manutenção Casa', 'Manutenção Carro', 'Educação', 'Vestuário', 'Pets', 'Outros'
];

let categoryChartInstance = null;
let timelineChartInstance = null;
let macroHistoryChartInstance = null;
let historyCategoryChartInstance = null;
let historyAveragesChartInstance = null;
let globalHistoryReports = [];
let activeHistoryMonths = globalHistoryReports.map(r => r.periodoInfo);


window.smplsCloudLoad = function(dataPackage) {
    if(!dataPackage) return;
    if(dataPackage.categories) customCategoryDB = dataPackage.categories;
    if(dataPackage.history) {
        globalHistoryReports = dataPackage.history;
        activeHistoryMonths = globalHistoryReports.map(r => r.periodoInfo);
    }
// Attempt to load the most recent month as active faturaData if nothing is loaded yet
    if(globalHistoryReports.length > 0 && (!faturaData.currentInvoice || faturaData.currentInvoice.length === 0)) {
        faturaData = JSON.parse(JSON.stringify(globalHistoryReports[globalHistoryReports.length - 1]));
        if(!faturaData.cartoes) faturaData.cartoes = {};
    }
    
    window.faturaData = faturaData;
_initFatura();
    aggregateGlobalFaturaData();
    calculateTotals();
    renderDynamicCards();
    updateHistoryCharts();
};

let faturaInitDone = false;
function _initFatura() {
    if (faturaInitDone) return;
    faturaInitDone = true;
    try {
        if(window.pdfjsLib && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
        setupDragAndDrop();
        setupHistory();
        initEmptyCharts();
        setupExport();
        setupFilters();
        setupFutureCardClick();
        setupSMPLSIntegration();
        renderHistoryToggles();
        updateHistoryCharts();
    } catch(err) {
        alert("Erro fatal na Fatura: " + err.message);
    }
}

try {
    
} catch(err) {
    alert("Erro raiz: " + err.message);
}

function setupFilters() {
    document.getElementById('search-input').addEventListener('input', (e) => {
        filterState.search = e.target.value.toLowerCase();
        renderTable();
    });
    document.getElementById('category-filter').addEventListener('change', (e) => {
        filterState.category = e.target.value;
        renderTable();
    });
    document.getElementById('clear-filters').addEventListener('click', () => {
        document.getElementById('search-input').value = '';
        document.getElementById('category-filter').value = 'ALL';
        filterState.search = '';
        filterState.category = 'ALL';
        renderTable();
    });

    const limitInput = document.getElementById('input-limit-total');
    if (faturaData.cardLimit > 0 && limitInput) {
        limitInput.textContent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(faturaData.cardLimit);
    }

    document.getElementById('table-body').addEventListener('change', (e) => {
        if (e.target.classList.contains('category-select')) {
            const txId = e.target.getAttribute('data-id');
            const newCat = e.target.value;
            const txIndex = faturaData.currentInvoice.findIndex(t => t.id === txId);
            if (txIndex !== -1) {
                const descStr = faturaData.currentInvoice[txIndex].desc.trim().toLowerCase();
                
                // Salvar no "banco" de aprendizado
                customCategoryDB[descStr] = newCat;
                
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ categories: customCategoryDB });
    }


                // Atualizar todos na fatura atual com o mesmo nome para economizar tempo
                faturaData.currentInvoice.forEach(t => {
                    if (t.desc.trim().toLowerCase() === descStr) {
                        t.cat = newCat;
                    }
                });

                updateDashboard();
            }
        }
    });
}

function setupDragAndDrop() {
    const currentZone = document.getElementById('drop-current');
    const prevZone = document.getElementById('drop-previous');
    
    const fileCurrent = document.getElementById('file-current');
    const filePrev = document.getElementById('file-previous');

    currentZone.addEventListener('click', (e) => {
        if (e.target.id === 'file-current') return;
        fileCurrent.click();
    });
    prevZone.addEventListener('click', (e) => {
        if (e.target.id === 'file-previous') return;
        filePrev.click();
    });
    
    // Injeção de feedback visual que as funções JS acoplaram com sucesso
    try {
        currentZone.querySelector('h3').innerText = "Importar Fatura (PDF) [Tudo Ok]";
    } catch(e) {}

    [currentZone, prevZone].forEach(zone => {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });
        zone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');
        });
    });

    currentZone.addEventListener('drop', (e) => {
        e.preventDefault();
        currentZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) {
            handlePDFUpload(e.dataTransfer.files[0]);
        }
    });

    fileCurrent.addEventListener('change', (e) => {
        if (e.target.files.length) handlePDFUpload(e.target.files[0]);
    });

    prevZone.addEventListener('drop', (e) => {
        e.preventDefault();
        prevZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) {
            handleJSONUpload(e.dataTransfer.files[0]);
        }
    });

    filePrev.addEventListener('change', (e) => {
        if (e.target.files.length) handleJSONUpload(e.target.files[0]);
    });
}

// ==========================================
// PDF PARSING ENGINE -> NUBANK FORMAT
// ==========================================
async function handlePDFUpload(file) {
    if(file.type !== "application/pdf") {
        alert("Por favor, suba um arquivo validamente PDF.");
        return;
    }
    document.getElementById('drop-current').innerHTML = `<i class="ph ph-spinner ph-spin" style="color:var(--accent-cyan)"></i><h3>Lendo PDF...</h3><p>Processando páginas</p>`;

    try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        let allLines = [];

        // Loop em todas as páginas para extrair texto preservando blocos
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            
            // Agrupar items pelo eixo Y para reconstruir a linha
            let lastY = null;
            let currentLine = '';
            
            // sort manually by Y desc, X asc to attempt normal reading order. Num bank usually returns in order though.
            for(let item of textContent.items) {
                // if Y changes drastically, new line
                if (lastY !== null && Math.abs(lastY - item.transform[5]) > 4) {
                    allLines.push(currentLine.trim());
                    currentLine = '';
                }
                currentLine += item.str;
                lastY = item.transform[5];
            }
            if(currentLine) allLines.push(currentLine.trim());
        }

        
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
            
            // --- Generic Active Parcels Merge (Per Bank) ---
            let oldParcels = (faturaData.cartoes[result.brand] && faturaData.cartoes[result.brand].parcelas) ? faturaData.cartoes[result.brand].parcelas : [];
            faturaData.cartoes[result.brand] = result;
            
            let newParcels = result.transactions.filter(t => t.type === 'parcelado');
            let mergedParcels = [...oldParcels];

            newParcels.forEach(np => {
                let cleanDesc = np.desc.trim().toLowerCase();
                let existing = mergedParcels.find(p => p.desc.trim().toLowerCase() === cleanDesc && p.val === np.val && p.parcels === np.parcels);
                if (existing) {
                    existing.crP = Math.max(existing.crP, np.crP);
                    if (np.date) existing.date = np.date;
                } else {
                    mergedParcels.push(Object.assign({}, np));
                }
            });
            faturaData.cartoes[result.brand].parcelas = mergedParcels.filter(p => p.crP <= p.parcels);
            // ----------------------------------
            
            aggregateGlobalFaturaData();
            calculateTotals();
            renderDynamicCards(); // Plota no Dashboard
            if (typeof window.renderDashboard === 'function' && window.currentMonth) {
                window.renderDashboard(window.currentMonth);
            }
            
            // Auto-Save: Persistir Fatura Atual no Histórico da Nuvem automaticamente!
            let historyCopy = JSON.parse(JSON.stringify(faturaData));
            if (!historyCopy.periodoInfo) {
                if (historyCopy.currentInvoice && historyCopy.currentInvoice.length > 0) {
                    let dFirst = historyCopy.currentInvoice[0].date;
                    let dLast = historyCopy.currentInvoice[historyCopy.currentInvoice.length-1].date;
                    historyCopy.periodoInfo = `${dFirst} - ${dLast}`;
                } else {
                    historyCopy.periodoInfo = `Período - ${new Date().toLocaleDateString('pt-BR')}`;
                }
            }
            faturaData.periodoInfo = historyCopy.periodoInfo; // Atualiza a variável global pro dashboard
            
            let existingIdx = globalHistoryReports.findIndex(r => r.periodoInfo === historyCopy.periodoInfo);
            if (existingIdx !== -1) globalHistoryReports[existingIdx] = historyCopy;
            else globalHistoryReports.push(historyCopy);
            
            globalHistoryReports.sort((a,b) => new Date(a.exportDate || 0) - new Date(b.exportDate || 0));
            if(window.smplsCloudSave) window.smplsCloudSave({ history: globalHistoryReports });
            if (typeof updateHistoryCharts === 'function') updateHistoryCharts();
            
        } else {
            console.warn("Nenhum parser correspondente encontrado.");
        }

        let pInfo = faturaData.periodoInfo ? `<span style="color:var(--accent-cyan); font-weight: bold;">Período: ${faturaData.periodoInfo}</span>` : file.name;
        document.getElementById('drop-current').innerHTML = `<i class="ph ph-check-circle" style="color:var(--accent-cyan)"></i><h3>Fatura Carregada</h3><p>${pInfo}</p>`;

    } catch (err) {
        console.error(err);
        document.getElementById('drop-current').innerHTML = `<i class="ph ph-warning" style="color:var(--accent-red)"></i><h3>Erro ao ler</h3><p>O arquivo PDF não está no padrão ou corrompido.</p>`;
    }
}

function parseNubankLines(lines) {
    let transactions = [];

    // Tentar extrair o limite do cartão lendo todo o texto
    const fullText = lines.join(" ");
    let matchLimit = fullText.match(/limite.*?(?:R\$)\s*([\d\.]*,\d{2})/i);
    if (!matchLimit) matchLimit = fullText.match(/(?:cr[eé]dito).*?(?:R\$)\s*([\d\.]*,\d{2})/i);
    
    if (matchLimit) {
        let extractedLimit = parseFloat(matchLimit[1].replace(/\./g, "").replace(",", "."));
        if (extractedLimit > 0) {
            faturaData.cardLimit = extractedLimit;
            //
            const limitInput = document.getElementById('input-limit-total');
            if (limitInput) limitInput.textContent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(extractedLimit);
        }
    }

    // Linha completa tipo: "06 JUL Alura - Parcela 6/12 R$ 87,20" ou "16 JUL Apple.Com/Bill R$ 5,90"
    const lineRegex = /^(\d{2}\s+(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ))\s*(.*?)(?:\s*(?:-\s*)?(?:Parcela\s+)?(\d+)\/(\d+))?\s*(?:−|-)?R\$\s*([\d\.]*,\d{2})$/i;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        if (!line) continue;

        let match = line.match(lineRegex);
        if (match) {
            let tempDate = match[1].trim();
            let desc = match[2].trim();
            let cParcel = match[3] ? parseInt(match[3]) : null;
            let tParcel = match[4] ? parseInt(match[4]) : null;
            
            // Tratar formatação de número (ex: 1.869,99 -> 1869.99)
            let valRaw = match[5].replace(/\./g, "").replace(",", ".");
            let val = parseFloat(valRaw);

            // Ignorar pagamentos da fatura em si e taxas/juros/multas
            const dLower = desc.toLowerCase();
            const isPagamento = dLower.includes("pagamento em") || dLower.includes("pagamento recebido");
            const isTaxaAtraso = dLower.includes("rotativo") || 
                                 dLower.includes("juros") || 
                                 dLower.includes("multa") || 
                                 dLower.includes("iof") || 
                                 dLower.includes("encerramento de d") ||
                                 dLower.includes("encargos") ||
                                 dLower.includes("saldo restante");

            if (!isPagamento && !isTaxaAtraso) {
                transactions.push({
                    id: 'tx-' + Math.random().toString(36).substr(2, 9),
                    date: tempDate,
                    desc: desc,
                    cat: autoCategorize(desc),
                    type: tParcel ? 'parcelado' : 'vista',
                    val: val, 
                    crP: cParcel,
                    parcels: tParcel,
                    fullVal: tParcel ? (val * tParcel) : val 
                });
            }
        }
    }

    faturaData.currentInvoice = transactions;

    // For manual JSON, default to Nubank generic logic due to lack of parser signature
    if (!faturaData.cartoes['nubank']) faturaData.cartoes['nubank'] = { brand: 'nubank', transactions: [] };
    let oldParcels = faturaData.cartoes['nubank'].parcelas || [];
    let newParcels = transactions.filter(t => t.type === 'parcelado');
    let mergedParcels = [...oldParcels];
    
    newParcels.forEach(np => {
        let cleanDesc = np.desc.trim().toLowerCase();
        let existing = mergedParcels.find(p => p.desc.trim().toLowerCase() === cleanDesc && p.val === np.val && p.parcels === np.parcels);
        if (existing) {
            existing.crP = Math.max(existing.crP, np.crP);
            if (np.date) existing.date = np.date;
        } else {
            mergedParcels.push(Object.assign({}, np));
        }
    });
    faturaData.cartoes['nubank'].parcelas = mergedParcels.filter(p => p.crP <= p.parcels);
    
    // Obter período cronológico extraído das linhas
    if (transactions.length > 0) {
        let dateFirst = transactions[0].date;
        let dateLast = transactions[transactions.length - 1].date;
        faturaData.periodoInfo = `${dateFirst} - ${dateLast}`;
    }

    updateDashboard();
    if (typeof window.smplsRenderAll === 'function') window.smplsRenderAll();
}

function autoCategorize(desc) {
    const text = desc.trim().toLowerCase();

    // 1. Checar primeiro no "Banco" pessoal do usuario
    if (customCategoryDB[text]) {
        return customCategoryDB[text];
    }

    // 2. Fallbacks de lógica pré-estabelecida
    if(text.includes('ifood') || text.includes('ifd') || text.includes('restaurante') || text.includes('padaria') || text.includes('assados') || text.includes('hotgrill')) return 'Alimentação';
    if(text.includes('posto') || text.includes('petromile') || text.includes('ipiranga') || text.includes('shell') || text.includes('br mania')) return 'Combustível';
    if(text.includes('uber') || text.includes('99') || text.includes('auto center')) return 'Transporte';
    if(text.includes('mercado') || text.includes('atacadista') || text.includes('mercearia') || text.includes('amigao')) return 'Mercado';
    if(text.includes('netflix') || text.includes('spotify') || text.includes('apple.com') || text.includes('amazon') || text.includes('alura')) return 'Assinaturas / Serv.';
    if(text.includes('wellhub') || text.includes('farmacia') || text.includes('cartao de todos') || text.includes('oticas')) return 'Saúde & Bem-estar';
    if(text.includes('shopee') || text.includes('netshoes')) return 'Compras Online';
    
    return 'Outros';
}

function handleJSONUpload(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            faturaData.previousReport = data;
            document.getElementById('drop-previous').innerHTML = `<i class="ph ph-check-circle" style="color:var(--accent-green)"></i><h3>Relatório Carregado</h3><p>Comparativo ativado</p>`;
            updateDashboard();
        } catch(err) {
            alert('Arquivo JSON inválido.');
        }
    };
    reader.readAsText(file);
}

// ==========================================
// CORE LOGIC & RENDERING
// ==========================================

function updateDashboard() {
    calculateTotals();
    renderTable();
    updateCharts();
    renderFutureView();
}


function aggregateGlobalFaturaData() {
    if(!faturaData.cartoes) faturaData.cartoes = {};
    
    // Auto-upgrade legacy FinDash data to SMPLS multi-bank format (assumes Nubank as default from v1)
    if(Object.keys(faturaData.cartoes).length === 0 && faturaData.currentInvoice && faturaData.currentInvoice.length > 0) {
        let extractedParcels = faturaData.currentInvoice.filter(t => t.parcels && t.parcels > 1);
        faturaData.cartoes['nubank'] = {
            brand: 'nubank',
            limit: faturaData.cardLimit || 0,
            transactions: faturaData.currentInvoice,
            parcelas: JSON.parse(JSON.stringify(extractedParcels))
        };
    }

    if(Object.keys(faturaData.cartoes).length === 0) return; // Still empty

    faturaData.currentInvoice = [];
    faturaData.cardLimit = 0;
    
    for(let brand in faturaData.cartoes) {
        let card = faturaData.cartoes[brand];
        faturaData.currentInvoice = faturaData.currentInvoice.concat(card.transactions);
        faturaData.cardLimit += card.limit;
    }
}

function calculateTotals() {
    aggregateGlobalFaturaData();

    // Compatibilidade com dados antigos que não tem array de transações detalhado guardado no log (somas já vêm prontas do payload)
    if (faturaData.currentInvoice) {
        // Na fatura do nubank, o valor q vem na linha já é o do mês, mesmo para parcelados.
        // Ex: "Item - Parcela 2/3 R$ 50,00".
        
        faturaData.totalCurrent = faturaData.currentInvoice.reduce((acc, t) => acc + t.val, 0);

        // Calcular divida proximo mes pra frente baseando nas parcelas restantes GLOBAIS
        faturaData.futureDebt = 0;
        for (let b in faturaData.cartoes) {
            let pArr = faturaData.cartoes[b].parcelas || [];
            faturaData.futureDebt += pArr.reduce((acc, t) => {
                let remaining = t.parcels - t.crP;
                if(remaining > 0) return acc + (t.val * remaining);
                return acc;
            }, 0);
        }

        // Group by category
        faturaData.categories = {};
        faturaData.currentInvoice.forEach(t => {
            faturaData.categories[t.cat] = (faturaData.categories[t.cat] || 0) + t.val;
        });
    } else {
        faturaData.totalCurrent = faturaData.totalCurrent || 0;
        faturaData.futureDebt = faturaData.futureDebt || 0;
        faturaData.categories = faturaData.categories || {};
    }

    document.getElementById('total-current').innerText = formatCurrency(faturaData.totalCurrent);
    document.getElementById('total-future').innerText = formatCurrency(faturaData.futureDebt);

    // Gestão do Limite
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
        progressBar.style.backgroundColor = styleConfig.primary;
    }

    // Comparativo
    if (faturaData.previousReport) {
        let diff = faturaData.totalCurrent - faturaData.previousReport.totalCurrent;
        let pct = (diff / faturaData.previousReport.totalCurrent) * 100;
        let diffEl = document.getElementById('total-diff');
        
        if (diff > 0) {
            diffEl.innerHTML = `<span style="color: var(--accent-red)">+ ${formatCurrency(Math.abs(diff))}</span> <span style="font-size:14px">(${pct.toFixed(1)}%)</span>`;
        } else {
            diffEl.innerHTML = `<span style="color: var(--accent-green)">- ${formatCurrency(Math.abs(diff))}</span> <span style="font-size:14px">(${pct.toFixed(1)}%)</span>`;
        }
    } else {
        document.getElementById('total-diff').innerText = `Sem dados anteriores`;
    }

    // Atualizar as opções do filtro
    const catSelect = document.getElementById('category-filter');
    catSelect.innerHTML = '<option value="ALL">Todas as Categorias</option>';
    Object.keys(faturaData.categories).forEach(cat => {
        catSelect.innerHTML += `<option value="${cat}">${cat}</option>`;
    });
}

function renderTable() {
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';

    let filtered = faturaData.currentInvoice.filter(t => {
        let matchCat = (filterState.category === 'ALL' || t.cat === filterState.category);
        let matchSearch = (filterState.search === '' || t.desc.toLowerCase().includes(filterState.search));
        return matchCat && matchSearch;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Nenhuma transação encontrada para este filtro.</td></tr>`;
        return;
    }

    filtered.forEach(t => {
        const tr = document.createElement('tr');
        
        let typeBadge = t.type === 'vista' ? 
            `<span class="badge vista">À vista</span>` : 
            `<span class="badge parcelado">${t.crP}/${t.parcels}x</span>`;

        let catOptions = AVAILABLE_CATEGORIES.map(c => 
            `<option value="${c}" ${c === t.cat ? 'selected' : ''}>${c}</option>`
        ).join('');

        if (!AVAILABLE_CATEGORIES.includes(t.cat)) {
            catOptions += `<option value="${t.cat}" selected>${t.cat}</option>`;
        }

        tr.innerHTML = `
            <td>${t.date}</td>
            <td style="font-weight: 500">${t.desc}</td>
            <td>
                <select class="category-select" data-id="${t.id}">
                    ${catOptions}
                </select>
            </td>
            <td>${typeBadge}</td>
            <td>${formatCurrency(t.val)}</td>
        `;
        tbody.appendChild(tr);
    });
}

function updateCharts() {
    const labels = Object.keys(faturaData.categories);
    const dataVals = Object.values(faturaData.categories);

    const palette = ['#F84525', '#FC5E41', '#F99B20', '#F3C033', '#F6D268', '#FFE082', '#FFECB3'];

    categoryChartInstance.data.labels = labels;
    categoryChartInstance.data.datasets[0].data = dataVals;
    categoryChartInstance.data.datasets[0].backgroundColor = palette.slice(0, Math.max(1, labels.length));
    categoryChartInstance.update();

    if (faturaData.previousReport) {
        const allCats = [...new Set([...Object.keys(faturaData.categories), ...Object.keys(faturaData.previousReport.categories)])]
            .sort((a, b) => (faturaData.categories[b] || 0) - (faturaData.categories[a] || 0))
            .slice(0, 15);
        
        const currData = allCats.map(c => faturaData.categories[c] || 0);
        const prevData = allCats.map(c => faturaData.previousReport.categories[c] || 0);

        timelineChartInstance.data.labels = allCats;
        timelineChartInstance.data.datasets = [
            {
                label: 'Mês Anterior',
                data: prevData,
                backgroundColor: 'rgba(142, 152, 168, 0.4)',
                borderRadius: 4
            },
            {
                label: 'Este Mês',
                data: currData,
                backgroundColor: styleConfig.primary,
                borderRadius: 4
            }
        ];
        timelineChartInstance.update();
    } else {
        timelineChartInstance.data.labels = ['Mês Atual'];
        timelineChartInstance.data.datasets = [{
            label: 'Gastos Totais',
            data: [faturaData.totalCurrent],
            backgroundColor: styleConfig.secondary,
            borderRadius: 6
        }];
        timelineChartInstance.update();
    }
}

function initEmptyCharts() {
    Chart.defaults.color = styleConfig.textMuted;
    Chart.defaults.font.family = "'Outfit', sans-serif";

    categoryChartInstance = new Chart(document.getElementById('categoryChart'), {
        type: 'doughnut',
        data: {
            labels: ['Importe a Fatura'],
            datasets: [{
                data: [1],
                backgroundColor: ['rgba(148,163,184,0.3)'],
                borderWidth: 0,
                cutout: '75%'
            }]
        },
        options: {
            onClick: (e, elements) => {
                if (elements.length > 0) {
                    const idx = elements[0].index;
                    const clickedCat = categoryChartInstance.data.labels[idx];
                    const catSelect = document.getElementById('category-filter');
                    catSelect.value = clickedCat;
                    catSelect.dispatchEvent(new Event('change'));
                    
                    // scroll to table smoothly
                    document.querySelector('.details-section').scrollIntoView({ behavior: 'smooth' });
                }
            },
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { position: 'right' },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) { label += ': '; }
                            if (context.parsed !== null) {
                                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed);
                            }
                            return label;
                        }
                    }
                }
            }
        }
    });

    timelineChartInstance = new Chart(document.getElementById('timelineChart'), {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) { label += ': '; }
                            if (context.parsed.y !== null) {
                                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
                            }
                            return label;
                        }
                    }
                }
            },
            scales: {
                y: { 
                    grid: { color: 'rgba(148,163,184,0.3)' }, 
                    border: { display: false },
                    ticks: {
                        callback: function(value) {
                            return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
                        }
                    }
                },
                x: { grid: { display: false }, border: { display: false } }
            }
        }
    });

    macroHistoryChartInstance = new Chart(document.getElementById('macroHistoryChart'), {
        type: 'line',
        data: { labels: ['Nenhum dado'], datasets: [{ label: 'Vazio', data: [0], borderColor: 'rgba(148,163,184,0.3)' }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
                        }
                    }
                }
            },
            scales: {
                y: { grid: { color: 'rgba(148,163,184,0.3)' }, border: { display: false }, stacked: false },
                x: { grid: { display: false }, border: { display: false }, stacked: false }
            }
        }
    });

    historyCategoryChartInstance = new Chart(document.getElementById('historyCategoryChart'), {
        type: 'bar',
        data: { labels: ['Nenhuma'], datasets: [{ label: 'Vazio', data: [0], backgroundColor: 'rgba(148,163,184,0.3)' }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { tooltip: { callbacks: { label: function(c) { return c.dataset.label + ': ' + new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(c.parsed.y); } } } },
            onClick: (e, elements) => {
                if (elements.length > 0) {
                    const ctx = elements[0];
                    const catName = historyCategoryChartInstance.data.datasets[ctx.datasetIndex].label;
                    const monthLabel = historyCategoryChartInstance.data.labels[ctx.index];
                    openHistoryCategoryModal(catName, monthLabel);
                }
            },
            scales: {
                y: { stacked: true, grid: { color: 'rgba(148,163,184,0.3)' }, border: { display: false } },
                x: { stacked: true, grid: { display: false }, border: { display: false } }
            }
        }
    });

    historyAveragesChartInstance = new Chart(document.getElementById('historyAveragesChart'), {
        type: 'doughnut',
        data: { labels: ['Nenhuma'], datasets: [{ data: [1], backgroundColor: ['rgba(148,163,184,0.3)'], borderWidth: 0 }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            onClick: (e, elements) => {
                if (elements.length > 0) {
                    const idx = elements[0].index;
                    const catName = historyAveragesChartInstance.data.labels[idx];
                    openHistoryCategoryModal(catName, "ALL");
                }
            },
            plugins: {
                legend: { position: 'right', labels: { color: '#8b949e', padding: 20, font: { family: "'Inter', sans-serif" } } },
                tooltip: { callbacks: { label: function(c) { return c.label + ': ' + new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(c.raw); } } }
            }
        }
    });
}

function setupExport() {
    const btnExport = document.getElementById('btn-export');
    if (!btnExport) return; // Segurança contra travamento se o botão for removido
    
    btnExport.addEventListener('click', () => {
        if (!faturaData.currentInvoice || faturaData.currentInvoice.length === 0) {
            alert('Nenhum dado processado para exportar.');
            return;
        }
        const payload = {
            exportDate: new Date().toISOString(),
            totalCurrent: faturaData.totalCurrent,
            futureDebt: faturaData.futureDebt,
            categories: faturaData.categories,
            periodoInfo: faturaData.periodoInfo
        };
        
        let periodSlug = faturaData.periodoInfo ? faturaData.periodoInfo.replace(/[^a-zA-Z0-9]/g, "_") : new Date().getTime();
        let fileName = `Fatura_${periodSlug}.json`;
        
        let dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
        
        const dn = document.createElement('a');
        dn.style.display = 'none';
        dn.href = dataStr;
        dn.download = fileName;
        
        document.body.appendChild(dn);
        dn.click();
        document.body.removeChild(dn);
    });
}

function formatCurrency(val) {
    if (localStorage.getItem('hideValues') === 'true') return 'R$ ••••••';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
}

// ==========================================
// SPA ROUTER & NEW TABS
// ==========================================

function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            
            document.querySelectorAll('.view-section').forEach(v => v.style.display = 'none');
            
            const targetId = item.getAttribute('data-view');
            if (targetId) {
                document.getElementById(targetId).style.display = 'block';
                // Trigger chart resizes
                if (targetId === 'view-history') {
                    if (macroHistoryChartInstance) macroHistoryChartInstance.resize();
                    if (historyCategoryChartInstance) historyCategoryChartInstance.resize();
                    if (historyAveragesChartInstance) historyAveragesChartInstance.resize();
                }
            }
        });
    });
}

function setupHistory() {
    const historyZone = document.getElementById('drop-history');
    const historyFile = document.getElementById('file-history');

    historyZone.addEventListener('click', () => historyFile.click());
    
    historyZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        historyZone.classList.add('drag-over');
    });
    historyZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        historyZone.classList.remove('drag-over');
    });

    historyZone.addEventListener('drop', (e) => {
        e.preventDefault();
        historyZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) {
            handleHistoryUpload(e.dataTransfer.files);
        }
    });

    historyFile.addEventListener('change', (e) => {
        if (e.target.files.length) handleHistoryUpload(e.target.files);
    });
}

async function handleHistoryUpload(fileList) {
    let loadedReports = [];
    document.getElementById('drop-history').innerHTML = `<i class="ph ph-spinner ph-spin" style="color:var(--accent-cyan)"></i><h3>Lendo Arquivos...</h3><p>Processando, aguarde</p>`;
    
    for (let i = 0; i < fileList.length; i++) {
        let file = fileList[i];
        
        if (file.type === "application/pdf" || file.name.toLowerCase().endsWith('.pdf')) {
            try {
                const arrayBuffer = await file.arrayBuffer();
                const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
                let allLines = [];
                for (let k = 1; k <= pdf.numPages; k++) {
                    const page = await pdf.getPage(k);
                    const textContent = await page.getTextContent();
                    let lastY = null;
                    let currentLine = '';
                    for (let item of textContent.items) {
                        if (lastY !== null && Math.abs(lastY - item.transform[5]) > 4) {
                            allLines.push(currentLine.trim());
                            currentLine = '';
                        }
                        currentLine += item.str;
                        lastY = item.transform[5];
                    }
                    if(currentLine) allLines.push(currentLine.trim());
                }
                
                const lineRegex = /^(\d{2}\s+(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ))\s+(.*?)(?:\s+-\s+Parcela\s+(\d+)\/(\d+))?\s+(?:−|-)?R\$\s*([\d\.]*,\d{2})$/i;
                let transactions = [];
                allLines.forEach(line => {
                    if (!line) return;
                    let match = line.match(lineRegex);
                    if (match) {
                        let desc = match[2].trim();
                        let val = parseFloat(match[5].replace(/\./g, "").replace(",", "."));
                        const dLower = desc.toLowerCase();
                        const isPagamento = dLower.includes("pagamento em") || dLower.includes("pagamento recebido");
                        const isTaxa = dLower.includes("rotativo") || dLower.includes("juros") || dLower.includes("multa") || dLower.includes("iof") || dLower.includes("encerramento de d") || dLower.includes("encargos") || dLower.includes("saldo restante");
                        if (!isPagamento && !isTaxa) {
                            let dLower = desc.trim().toLowerCase();
                            let cat = customCategoryDB[dLower] ? customCategoryDB[dLower] : (window.getCategory ? window.getCategory({name: desc}) : autoCategorize(desc));
                            transactions.push({ id: 'htx-' + Math.random().toString(36).substr(2,9), desc: desc, date: match[1].trim(), val: val, cat: cat });
                        }
                    }
                });

                if (transactions.length > 0) {
                    let total = transactions.reduce((acc, t) => acc + t.val, 0);
                    
                    let categorySums = {};
                    transactions.forEach(t => {
                        categorySums[t.cat] = (categorySums[t.cat] || 0) + t.val;
                    });
                    
                    let matchName = file.name.match(/20\d{2}-(\d{2})/);
                    let labelStr = "";
                    if (matchName) {
                         const mNames = ["JAN","FEV","MAR","ABR","MAI","JUN","JUL","AGO","SET","OUT","NOV","DEZ"];
                         labelStr = mNames[parseInt(matchName[1])-1] + "-" + file.name.substr(file.name.indexOf("20"), 4);
                    } else {
                         labelStr = transactions[0].date.split(" ")[1] + " (" + file.name.substr(0, 10).replace('.pdf','') + ")";
                    }

                    loadedReports.push({
                         periodoInfo: labelStr,
                         totalCurrent: total,
                         categories: categorySums,
                         transactions: transactions,
                         exportDate: file.lastModified 
                    });
                }
            } catch(e) {
                console.error("Falha ao ler PDF " + file.name, e);
            }
        } 
        else if (file.name.toLowerCase().endsWith('.json')) {
            let text = await file.text();
            try {
                let data = JSON.parse(text);
                if (data.totalCurrent !== undefined) {
                    if (!data.periodoInfo) {
                        let d = new Date(data.exportDate || new Date());
                        data.periodoInfo = `Mês - ${d.toLocaleDateString('pt-BR')}`;
                    }
                    loadedReports.push(data);
                }
            } catch(e) {
                console.error('Falha ao parsear JSON:', e);
            }
        }
    }
    
    if (loadedReports.length === 0) {
        alert("Nenhum relatório PDF da fatura NuBank (ou JSON válido) foi detectado nos arquivos selecionados!");
        document.getElementById('drop-history').innerHTML = `<i class="ph ph-warning" style="color:var(--accent-red)"></i><h3>Erro ao ler</h3><p>Verifique o padrão dos arquivos.</p>`;
        return;
    }
    
    // Merge loadedReports into globalHistoryReports avoiding exact duplicates (by periodoInfo)
    loadedReports.forEach(newReport => {
        let existingIdx = globalHistoryReports.findIndex(r => r.periodoInfo === newReport.periodoInfo);
        if (existingIdx !== -1) {
             globalHistoryReports[existingIdx] = newReport;
        } else {
             globalHistoryReports.push(newReport);
        }
    });

    globalHistoryReports.sort((a,b) => {
        let da = new Date(a.exportDate || 0);
        let db = new Date(b.exportDate || 0);
        return da - db;
    });

    
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ history: globalHistoryReports });
    }


    try {
        const titleEl = document.querySelector('#drop-history h3');
        const iconEl = document.querySelector('#drop-history i');
        if (titleEl) titleEl.innerText = `${globalHistoryReports.length} Faturas Processadas!`;
        if (iconEl) iconEl.className = 'ph ph-check-circle';
    } catch(err) {}

    loadedReports.forEach(r => {
        if (!activeHistoryMonths.includes(r.periodoInfo)) activeHistoryMonths.push(r.periodoInfo);
    });

    renderHistoryToggles();
    updateHistoryCharts();
}

function renderHistoryToggles() {
    const container = document.getElementById('history-month-toggles');
    if (!container) return;
    container.innerHTML = '';
    
    if (globalHistoryReports.length === 0) {
        container.innerHTML = '<span style="color: var(--text-muted); font-size: 13px;">Nenhuma fatura carregada ainda.</span>';
        return;
    }
    
    globalHistoryReports.forEach(r => {
        const isActive = activeHistoryMonths.includes(r.periodoInfo);
        const btn = document.createElement('button');
        btn.innerText = r.periodoInfo;
        if (isActive) {
            btn.style.cssText = 'background: var(--primary); color: #fff; border: 1px solid var(--primary); outline: none; cursor: pointer; border-radius: 4px; padding: 4px 10px; font-size: 12px; font-weight: 600; transition: 0.2s;';
        } else {
            btn.style.cssText = 'background: rgba(148,163,184,0.3); color: var(--text-muted); border: 1px solid var(--glass-border); outline: none; cursor: pointer; border-radius: 4px; padding: 4px 10px; font-size: 12px; font-weight: 500; transition: 0.2s;';
        }
        btn.onclick = () => {
             if (isActive) {
                 activeHistoryMonths = activeHistoryMonths.filter(m => m !== r.periodoInfo);
             } else {
                 activeHistoryMonths.push(r.periodoInfo);
             }
             renderHistoryToggles();
             updateHistoryCharts();
        };
        container.appendChild(btn);
    });
}

function updateHistoryCharts() {
    if (globalHistoryReports.length === 0) return;

    // Recalcular as somas caso as categorias tenham sido modificadas pela UX de drill-down
    globalHistoryReports.forEach(r => {
        if (r.transactions && r.transactions.length > 0) {
            let catSums = {};
            r.transactions.forEach(t => {
                catSums[t.cat] = (catSums[t.cat] || 0) + t.val;
            });
            r.categories = catSums;
        }
    });

    let visibleReports = globalHistoryReports.filter(r => activeHistoryMonths.includes(r.periodoInfo));
    if (visibleReports.length === 0) {
        if(macroHistoryChartInstance) {
            macroHistoryChartInstance.data.labels = ['Nenhum dado'];
            macroHistoryChartInstance.data.datasets[0].data = [0];
            macroHistoryChartInstance.update();
        }
        if(historyCategoryChartInstance) {
            historyCategoryChartInstance.data.labels = ['Nenhum dado'];
            historyCategoryChartInstance.data.datasets = [{ label: 'Vazio', data: [0], backgroundColor: 'rgba(148,163,184,0.3)' }];
            historyCategoryChartInstance.update();
        }
        if(historyAveragesChartInstance) {
            historyAveragesChartInstance.data.labels = ['Nenhuma'];
            historyAveragesChartInstance.data.datasets[0].data = [1];
            historyAveragesChartInstance.data.datasets[0].backgroundColor = ['rgba(148,163,184,0.3)'];
            historyAveragesChartInstance.update();
        }
        return;
    }

    const labels = visibleReports.map(r => r.periodoInfo);
    const totals = visibleReports.map(r => r.totalCurrent);
    
    macroHistoryChartInstance.data.labels = labels;
    macroHistoryChartInstance.data.datasets = [{
        label: 'Gasto Total Mensal',
        data: totals,
        borderColor: styleConfig.primary,
        backgroundColor: 'rgba(248, 69, 37, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.3
    }];
    macroHistoryChartInstance.update();

    // 1. Plot Stacked Bars
    const categoriesSet = new Set();
    visibleReports.forEach(r => {
        if (r.categories) Object.keys(r.categories).forEach(c => categoriesSet.add(c));
    });

    const localCatColors = { 
      "Moradia": "#F84525", "Casa": "#FC5E41", "Manutenção Casa": "#F99B20",
      "Telecom": "#F3C033", "Assinaturas / Serv.": "#F6D268",
      "Educação": "#FFE082", "Saúde": "#F84525", "Saúde & Bem-estar": "#FC5E41",
      "Transporte": "#F99B20", "Combustível": "#F3C033", "Manutenção Carro": "#F6D268",
      "Lazer": "#FFE082", "Alimentação": "#F84525", "Mercado": "#FC5E41",
      "Cartões": "#F99B20", "Compras": "#F3C033", "Compras Online": "#F6D268",
      "Vestuário": "#FFE082", "Pets": "#F84525", "Poupança": "#F3C033",
      "Outros": "#F99B20" 
    };
    
    const categoryDatasets = [];
    let globalSums = {};

    categoriesSet.forEach(cat => {
        let catData = visibleReports.map(r => r.categories ? (r.categories[cat] || 0) : 0);
        let catSum = catData.reduce((a,b) => a+b, 0);
        globalSums[cat] = catSum;
        
        categoryDatasets.push({
            label: cat,
            data: catData,
            backgroundColor: localCatColors[cat] || styleConfig.secondary,
            borderWidth: 0
        });
    });

    historyCategoryChartInstance.data.labels = labels;
    historyCategoryChartInstance.data.datasets = categoryDatasets;
    historyCategoryChartInstance.update();

    // 2. Plot Averages Doughnut
    let avgLabels = [];
    let avgData = [];
    let avgColors = [];

    // Sort to make the chart nicer
    let sortedCats = Object.keys(globalSums).sort((a,b) => globalSums[b] - globalSums[a]);

    sortedCats.forEach(cat => {
        if (globalSums[cat] > 0) {
            avgLabels.push(cat);
            avgData.push(globalSums[cat] / visibleReports.length); // Média mensal
            avgColors.push(localCatColors[cat] || styleConfig.secondary);
        }
    });

    historyAveragesChartInstance.data.labels = avgLabels;
    historyAveragesChartInstance.data.datasets = [{
        data: avgData,
        backgroundColor: avgColors,
        borderWidth: 1,
        borderColor: '#121420'
    }];
    historyAveragesChartInstance.update();
}

function openHistoryCategoryModal(catName, monthLabel) {
    let targetTxs = [];
    
    globalHistoryReports.forEach(r => {
        if (monthLabel === "ALL" || r.periodoInfo === monthLabel) {
            if (r.transactions) {
                targetTxs = targetTxs.concat(r.transactions.filter(t => t.cat === catName));
            }
        }
    });

    const tbody = document.getElementById('history-details-tbody');
    tbody.innerHTML = '';
    
    // Sort transactions by date loosely
    targetTxs.sort((a,b) => {
        if (!a.date || !b.date) return 0;
        return a.date.localeCompare(b.date);
    });

    targetTxs.forEach(t => {
        const tr = document.createElement('tr');
        
        let selHTML = `<select style="outline:none; border: 1px solid var(--glass-border); background: var(--input-bg); color: var(--text-main); font-size: 11px; padding: 2px 4px; border-radius: 4px; border-left: 3px solid ${window.catColors ? window.catColors[t.cat] : '#fff'};" onchange="triggerRetrainCategory('${t.desc.replace(/'/g, "\\'")}', this.value)">`;
        AVAILABLE_CATEGORIES.forEach(c => {
             selHTML += `<option value="${c}" style="background: var(--card-bg); color: var(--text-main);" ${c === t.cat ? 'selected' : ''}>${c}</option>`;
        });
        selHTML += `</select>`;

        tr.innerHTML = `
            <td style="padding: 8px; font-size: 11px; color: var(--text-muted);">${t.date || ''}</td>
            <td style="padding: 8px; font-size: 11px;">${t.desc}</td>
            <td style="padding: 8px;">${selHTML}</td>
            <td style="padding: 8px; font-size: 12px; color: var(--accent-red); font-weight: 500; text-align:right;">${formatCurrency(t.val)}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('history-details-title').innerHTML = `Transações: <span style="font-weight: 600; color: ${window.catColors ? window.catColors[catName] : '#fff'}">${catName}</span> <span style="font-size:12px; color: var(--text-muted);">(${monthLabel})</span>`;
    document.getElementById('modal-history-details').classList.remove('hidden');
}

window.triggerRetrainCategory = function(descRaw, newCat) {
    let dLower = descRaw.trim().toLowerCase();
    customCategoryDB[dLower] = newCat;
    
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ categories: customCategoryDB });
    }

    
    // Iterate globally across all retained reports and apply
    globalHistoryReports.forEach(r => {
        if (r.transactions) {
            r.transactions.forEach(t => {
                if (t.desc.trim().toLowerCase() === dLower) {
                    t.cat = newCat;
                }
            });
        }
    });
    
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ history: globalHistoryReports });
    }

    
    // Se a analise do cartão normal tbm tiver, sync it quickly so it doesn't desync conceptually
    if (faturaData.currentInvoice) {
        faturaData.currentInvoice.forEach(t => {
            if (t.desc.trim().toLowerCase() === dLower) t.cat = newCat;
        });
        updateDashboard();
    }

    updateHistoryCharts();
    
    // Automatically close the modal briefly? Or keep it open. Keeping it open is fine, but the item category visually changes. 
    // Actually, visually changing the color of the left border is enough or just let the user see it updated.
    // By re-rendering the history chart, the user already sees the fruit!
}

function setupSettings() {
    renderMemoryTable();
    
    document.getElementById('btn-forget-all').addEventListener('click', () => {
        if (confirm('Tem certeza que deseja apagar TODAS as regras de categorias aprendidas e seu limite do cartão? (As faturas atuais continuam intactas)')) {
            localStorage.removeItem('FinDash_CustomCategories');
            localStorage.removeItem('FinDash_CardLimit');
            customCategoryDB = {};
            faturaData.cardLimit = 0;
            
            const limitInput = document.getElementById('input-limit-total');
            if(limitInput) limitInput.textContent = '0,00';
            
            renderMemoryTable();
            updateDashboard();
            alert('Memória limpa com sucesso!');
        }
    });
    
    // Auto update config view if category changes from overview
    document.getElementById('table-body').addEventListener('change', (e) => {
        if (e.target.classList.contains('category-select')) renderMemoryTable();
    });
}

function renderMemoryTable() {
    const tbody = document.getElementById('memory-table-body');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    const rules = Object.keys(customCategoryDB);
    if (rules.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" class="empty-state">Sem regras cadastradas. Modifique a categoria de uma fatura para ensinar o sistema.</td></tr>`;
        return;
    }
    
    let html = '';
    rules.forEach(desc => {
        const cat = customCategoryDB[desc];
        html += `
            <tr>
                <td style="font-weight: 500">${desc}</td>
                <td><span class="badge" style="background: rgba(107, 76, 255, 0.1); color: var(--accent-indigo);">${cat}</span></td>
                <td style="text-align: center;">
                    <button class="action-btn btn-delete-rule" data-desc="${desc}" style="padding: 6px; width: auto; background: rgba(239, 68, 68, 0.1); border:none; border-radius: 4px; color: var(--accent-red); cursor: pointer;"><i class="ph ph-trash"></i></button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
    
    document.querySelectorAll('.btn-delete-rule').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const descToRemove = e.currentTarget.getAttribute('data-desc');
            delete customCategoryDB[descToRemove];
            
    if(window.smplsCloudSave) {
        window.smplsCloudSave({ categories: customCategoryDB });
    }

            renderMemoryTable();
            updateDashboard();
        });
    });
}

// ==========================================
// FUTURE DEBTS PAGE CONTROLLER
// ==========================================

function setupFutureCardClick() {
    const btnFutureCard = document.getElementById('card-future');
    if(btnFutureCard) {
        btnFutureCard.addEventListener('click', () => {
            const tab = document.querySelector('[data-view="view-future"]');
            if (tab) tab.click(); // Simula o clique no menu lateral de parcelas futuras
        });
    }
}

function renderFutureView() {
    const tbody = document.getElementById('view-future-body');
    const totalEl = document.getElementById('view-future-total');
    if (!tbody || !totalEl) return;
    
    tbody.innerHTML = '';
    
    let futureItems = [];
    for(let b in faturaData.cartoes) {
        if(faturaData.cartoes[b].parcelas) {
            futureItems = futureItems.concat(faturaData.cartoes[b].parcelas.filter(t => t.parcels > t.crP));
        }
    }
    
    if (futureItems.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="empty-state">Nenhuma parcela futura pendente encontrada no sistema.</td></tr>`;
        totalEl.innerText = formatCurrency(0);
        return;
    }

    // Ordenar da maior dívida pro futuro para a menor
    futureItems.sort((a,b) => {
        let debtA = a.val * (a.parcels - a.crP);
        let debtB = b.val * (b.parcels - b.crP);
        return debtB - debtA;
    });

    futureItems.forEach(t => {
        let remain = t.parcels - t.crP;
        let debtVal = remain * t.val;
        
        tbody.innerHTML += `
            <tr>
                <td style="font-weight: 500">${t.desc}</td>
                <td>${t.crP} de ${t.parcels} <span style="font-size: 11px; opacity: 0.6; display: block; margin-top: 3px;">Faltam ${remain}</span></td>
                <td>${formatCurrency(t.val)} /mês</td>
                <td style="color: var(--accent-red); font-weight: bold;">${formatCurrency(debtVal)}</td>
            </tr>
        `;
    });
    
}

// ==========================================
// SMPLS INTEGRATION CONTROLLER
// ==========================================

function setupSMPLSIntegration() {
    const btnInject = document.getElementById('fatura-inject-btn');
    if(btnInject) {
        btnInject.addEventListener('click', injectFaturaIntoSMPLS);
    }
}

function getNextMonthKeys(baseMonth, count) {
    let keys = [];
    let [y, m] = baseMonth.split('-').map(Number);
    for(let i=1; i<=count; i++) {
        let nY = y, nM = m + i;
        while(nM > 12) { nM -= 12; nY++; }
        keys.push(`${nY}-${nM.toString().padStart(2, '0')}`);
    }
    return keys;
}

function injectFaturaIntoSMPLS() {
    if (!faturaData.currentInvoice || faturaData.currentInvoice.length === 0) {
        alert("Nenhuma fatura importada para lançar!");
        return;
    }

    if (typeof appData === 'undefined' || typeof currentMonth === 'undefined') {
        alert("Engine do SMPLS não detectada.");
        return;
    }

    const currentM = currentMonth; // Ex: "2025-05"

    // 1. Injetar a Fatura Inteira Atual
    injectValueIntoMonth(currentM, "💳 FATURA NUBANK (TOTAL)", faturaData.totalCurrent);

    // 2. Projetar Parcelas Futuras
    let futureItems = faturaData.currentInvoice.filter(t => t.type === 'parcelado' && t.parcels > t.crP);
    
    // Agrupar quanto vamos jogar para cada mês sequencial
    // t.val é R$ mensal
    let futureMap = {}; // { '2025-06': acumulado... }
    
    futureItems.forEach(t => {
        let remain = t.parcels - t.crP;
        let monthKeys = getNextMonthKeys(currentM, remain);
        
        monthKeys.forEach(k => {
            if(!futureMap[k]) futureMap[k] = 0;
            futureMap[k] += t.val;
        });
    });

    // Injetar nos meses correspondentes
    Object.keys(futureMap).forEach(k => {
        // Se o mês ainda não existir na DB do SMPLS, a gente cria para não quebrar
        if (!appData[k]) appData[k] = [];
        injectValueIntoMonth(k, "💳 FATURA NUBANK (PARCELAS FUTURAS)", futureMap[k]);
    });

    // Salvar e recarregar
    if (typeof window.smplsSaveData === 'function') window.smplsSaveData();
    if (typeof window.smplsRenderAll === 'function') window.smplsRenderAll();
    
    // Atualizar a select do SMPLS caso novos meses tenham sido criados
    if (typeof window.smplsRenderMonthList === 'function') window.smplsRenderMonthList();

    alert(`Sucesso! Fatura de R$ ${faturaData.totalCurrent.toFixed(2)} injetada no mês ${currentM}.\nInjetadas provisões para ${Object.keys(futureMap).length} meses futuros!`);
}

function injectValueIntoMonth(monthKey, accName, value) {
    if (!appData[monthKey]) appData[monthKey] = [];
    
    // Procurar se ja existe uma conta NUBANK e atualizar, senao criar
    let existing = appData[monthKey].find(a => a.name === accName || a.name === "NU");
    if (existing) {
        existing.value = value;
        // zera o OK (marca como nao paga) caso tenha rolado mudanca de valor
        existing.ok = false;
        existing.name = accName; // Padronizar nome
    } else {
        appData[monthKey].push({
            id: Date.now() + Math.random(),
            name: accName,
            value: value,
            ok: false
        });
    }
}

})();

window.renderDynamicCards = function() {
    const defaultLogos = {
        'nubank': 'https://upload.wikimedia.org/wikipedia/commons/f/f7/Nubank_logo_2021.svg',
        'itau': 'https://upload.wikimedia.org/wikipedia/commons/1/18/Itau_logo.svg'
    };
    
    const bankColorsHex = {
        bradesco: '#CC092F', santander: '#EC0000', banco_do_brasil: '#003087', caixa: '#0046C0',
        inter: '#FF7A00', c6: '#1B1B1B', picpay: '#21C25E', mercado_pago: '#00B1EA',
        pagbank: '#00A868', neon: '#00D6D6', btg: '#0B1F3F', original: '#00B140',
        next: '#00E88F', will_bank: '#7B2FF7', pan: '#004A93', safra: '#002A5C',
        sicoob: '#00A651', sicredi: '#00954C', xp: '#000000', stone: '#00A868',
        digio: '#8B2FE0', agibank: '#FF6B00', bmg: '#003DA5', bv: '#FF6600', nubank: '#8A05BE'
    };

    function hexToRgb(hex) {
        if (!hex) return null;
        let c = hex.substring(1).split('');
        if(c.length === 3) c = [c[0], c[0], c[1], c[1], c[2], c[2]];
        c = '0x' + c.join('');
        return [(c>>16)&255, (c>>8)&255, c&255].join(',');
    }

    if(!window.dashGrid) return;
    const existingCards = document.querySelectorAll('.dynamic-fatura-card, .empty-fatura-card');
    existingCards.forEach(card => {
        let p = card.closest(".grid-stack-item");
        if(p) window.dashGrid.removeWidget(p);
    });
        
    if(!faturaData || !faturaData.cartoes || Object.keys(faturaData.cartoes).length === 0) {
        // Mostrar card vazio com estilo Nubank para o usuário saber onde fica
        let rgbStr = hexToRgb('#8A05BE');
        let fallbackHtml = `
        <div class="grid-stack-item-content dash-metric empty-fatura-card"
             style="background: linear-gradient(135deg, rgba(${rgbStr}, 0.18), rgba(${rgbStr}, 0.06));
                    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
                    border: 1px solid rgba(${rgbStr}, 0.30); border-radius: 16px;
                    box-shadow: 0 4px 24px rgba(${rgbStr}, 0.12); display: flex; flex-direction: column; align-items:center; justify-content:center; text-align:center;">
             <i class="ph ph-file-pdf" style="font-size: 32px; color:rgba(${rgbStr}, 0.8); margin-bottom: 8px;"></i>
             <h3 style="color: #fff; font-weight:600; margin-bottom: 4px;">Nenhuma Fatura Gerada</h3>
             <p style="color: rgba(255,255,255,0.6); font-size: 13px;">Use "Importar Fatura" no menu lateral</p>
        </div>`;
        window.dashGrid.addWidget({ w: 4, h: 2, autoPosition: true, content: fallbackHtml });
        return;
    }

    for(let brand in faturaData.cartoes) {
        let card = faturaData.cartoes[brand];
        
        let cardTotal = card.transactions ? card.transactions.reduce((acc, t) => acc + t.val, 0) : 0;
        
        let futureDebt = 0;
        let returnsNextMonth = 0;
        if(card.parcelas) {
            futureDebt = card.parcelas.reduce((acc, t) => {
                let remaining = t.parcels - t.crP;
                if(remaining > 0) return acc + (t.val * remaining);
                return acc;
            }, 0);
            
            returnsNextMonth = card.parcelas.reduce((acc, t) => {
                if(t.crP === t.parcels) {
                    return acc + t.val;
                }
                return acc;
            }, 0);
        }

        let cardLimit = card.limit || 0; let avail = cardLimit - (cardTotal + futureDebt);
        let pct = cardLimit > 0 ? Math.min(100, Math.max(0, ((cardTotal + futureDebt) / cardLimit) * 100)) : 0;
        let colorObj = pct > 85 ? '#F87171' : (pct > 65 ? '#FBBF24' : '#4ADE80');
        
        let logo = window.Parsers && window.Parsers[brand] ? window.Parsers[brand].logoUrl : defaultLogos[brand] || '';
        
        let rgbMatch = hexToRgb(bankColorsHex[brand]);
        
        let bgStyle = rgbMatch ? 
            `background: linear-gradient(135deg, rgba(${rgbMatch},0.18), rgba(${rgbMatch},0.06)); 
             backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); 
             border: 1px solid rgba(${rgbMatch},0.30); border-radius: 16px; 
             box-shadow: 0 4px 24px rgba(${rgbMatch},0.12);` 
            : `background: linear-gradient(135deg, rgba(148,163,184,0.18), rgba(148,163,184,0.06)); 
               backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); 
               border: 1px solid rgba(148,163,184,0.20); border-radius: 16px;`;
               
        let txtColorStyle = `color: #ffffff; text-shadow: 0 1px 4px rgba(0,0,0,0.4);`;
        let mutedTxtStyle = `color: rgba(255,255,255,0.75); text-shadow: 0 1px 4px rgba(0,0,0,0.4);`;

        let htmlContent = `
        <div class="grid-stack-item-content dynamic-fatura-card" style="padding: 16px; display: flex; flex-direction: column; justify-content: flex-start; ${bgStyle}">
            
            <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px; margin-bottom: 12px;">
                <div style="font-size: 11px; padding: 3px 8px; background: rgba(0,0,0,0.3); border-radius: 6px; font-weight: 600; ${txtColorStyle}">
                    Limite Total: ${formatCurrency(cardLimit)}
                </div>
                ${logo ? `<img src="${logo}" style="height: 22px; max-width: 70px; object-fit: contain; drop-shadow: 0 1px 2px rgba(0,0,0,0.5);" alt="${brand}">` : ''}
            </div>
            
            <div>
                <div style="font-size: 12px; margin-bottom: 4px; font-weight: 500; ${mutedTxtStyle}">Fatura do Mês Atual</div>
                <h2 class="money-value" style="margin: 0; font-size: 26px; ${txtColorStyle}">${formatCurrency(cardTotal)}</h2>
            </div>
            
            <div style="font-size: 13px; font-weight: 600; display:flex; justify-content:space-between; margin-top:16px;">
              <span style="${txtColorStyle}">Disponível:</span>
              <span class="money-value" style="font-family: inherit; color: ${avail > 0 ? '#4ADE80' : '#F87171'}; text-shadow: 0 1px 3px rgba(0,0,0,0.6);">${formatCurrency(avail)}</span>
            </div>
            <div style="font-size: 11px; display:flex; justify-content:space-between; margin-top:6px;">
              <span style="${mutedTxtStyle}">Retorna próx. mês:</span>
              <span class="money-value" style="color: #38BDF8; font-weight: 700; text-shadow: 0 1px 3px rgba(0,0,0,0.6);">+${formatCurrency(returnsNextMonth)}</span>
            </div>
            
            <div style="width: 100%; height: 6px; background: rgba(0,0,0,0.3); border-radius: 4px; margin-top: auto; overflow: hidden; box-shadow: inset 0 1px 3px rgba(0,0,0,0.3);" title="Comprometimento Total (${pct.toFixed(1)}%)">
                <div style="height: 100%; background: ${colorObj}; width: ${pct}%; border-radius: 4px; transition: width 0.7s, background 0.7s;"></div>
            </div>
        </div>
        `;
        
        window.dashGrid.addWidget({
            w: 4,
            h: 2,
            autoPosition: true,
            id: 'dash-card-' + brand,
            content: htmlContent
        });
    }
    
    
}
