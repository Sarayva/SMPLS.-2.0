window.Parsers = window.Parsers || {};

window.Parsers.nubank = {
    nome: "Nubank",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/f/f7/Nubank_logo_2021.svg",
    match: (text) => {
        return text.includes("NU PAGAMENTOS") || text.includes("Nubank") || text.match(/limite.*?(?:R\$)/i);
    },
    parse: function(lines, autoCategorizeFunc) {
        let transactions = [];
        let cardLimit = 0;

        const fullText = lines.join(" ");
        let matchLimit = fullText.match(/limite.*?(?:R\$)\s*([\d\.]*,\d{2})/i);
        if (!matchLimit) matchLimit = fullText.match(/(?:cr[eé]dito).*?(?:R\$)\s*([\d\.]*,\d{2})/i);
        
        if (matchLimit) {
            let extractedLimit = parseFloat(matchLimit[1].replace(/\./g, "").replace(",", "."));
            if (extractedLimit > 0) cardLimit = extractedLimit;
        }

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
                
                let valRaw = match[5].replace(/\./g, "").replace(",", ".");
                let val = parseFloat(valRaw);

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
                        desc: desc, // raw description, must sanitize on UI
                        cat: autoCategorizeFunc(desc),
                        type: tParcel ? 'parcelado' : 'vista',
                        val: val, 
                        crP: cParcel,
                        parcels: tParcel,
                        fullVal: tParcel ? (val * tParcel) : val 
                    });
                }
            }
        }
        
        return {
            brand: "nubank",
            limit: cardLimit,
            transactions: transactions
        };
    }
};
