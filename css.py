import os

css_path = r"index.css"

with open(css_path, "a", encoding="utf-8") as f:
    f.write("""

/* --- Native Dashboard Grid Layout --- */
.dash-grid-native {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 20px;
    grid-auto-flow: dense;
    width: 100%;
    margin-top: 20px;
}

.native-grid-card {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 120px;
}

.native-grid-card .grid-stack-item-content {
    flex: 1;
    height: 100%;
    width: 100%;
}

/* Span wider cards naturally on desktop */
@media (min-width: 1024px) {
    [gs-id="card-analise"], [gs-id="card-linha-ano"] {
        grid-column: span 2;
        min-height: 280px;
    }
    
    [gs-id="card-top-despesas"] {
        grid-column: span 3;
        min-height: 380px;
    }

    [gs-id="card-parcelas"] {
        grid-row: span 2;
        min-height: 320px;
    }
}
""")

print("css patched")
