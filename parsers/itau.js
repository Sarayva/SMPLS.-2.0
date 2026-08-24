window.Parsers = window.Parsers || {};

window.Parsers.itau = {
    nome: "Itaú",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/1/18/Itau_logo.svg",
    match: (text) => {
        return text.includes("ITAU UNIBANCO") || text.includes("Itaúcard") || text.includes("Itaucard");
    },
    parse: function(lines, autoCategorizeFunc) {
        let transactions = [];
        let cardLimit = 0;

        // Implementação futura específica do Regex do Itaucard
        // Skeleton mock:
        return {
            brand: "itau",
            limit: cardLimit,
            transactions: transactions
        };
    }
};
