import os
import re

html_path = r"index.html"
js_path = r"fatura_app.js"
css_path = r"index.css"

with open(html_path, "r", encoding="utf-8") as f:
    html = f.read()

# 1. Remove Gridstack Scripts & CSS
html = re.sub(r'<link href="https://cdnjs\.cloudflare\.com/ajax/libs/gridstack\.js.*?/>', "", html, flags=re.DOTALL)
html = re.sub(r'<script src="https://cdnjs\.cloudflare\.com/ajax/libs/gridstack\.js.*?</script>', "", html, flags=re.DOTALL)

# 2. Remove initGridStack block
html = re.sub(r'let dashGrid;.*?function initGridStack\(\) \{.*?\n\s*\}\n\s*initGridStack\(\);', "", html, flags=re.DOTALL)

# 3. Clean up HTML markup (remove gs-w, gs-h, gs-id, grid-stack-item)
html = html.replace('class="grid-stack-item"', 'class="native-grid-card"')
html = html.replace('class="grid-stack"', 'class="dash-grid-native"')
html = re.sub(r'\s*gs-[a-z]="[^"]*"', "", html)
# Remove the inner wrapper div grid-stack-item-content because native grid doesn't need it!
# Wait, it's safer to just let the wrapper stay as a standard div, or strip it. Let's just leave it, it's harmless.

with open(html_path, "w", encoding="utf-8") as f:
    f.write(html)

with open(js_path, "r", encoding="utf-8") as f:
    js = f.read()

# 1. Update renderDynamicCards to append natively
js = re.sub(r'if\(!window\.dashGrid\) return;', 'const grid = document.querySelector(".dash-grid-native");\n    if(!grid) return;', js)
js = re.sub(r'existingCards\.forEach\(card => \{.*?\n.*?if\(p\) window\.dashGrid\.removeWidget\(p\);\n.*?\}\);', 
    'existingCards.forEach(card => card.closest(".native-grid-card")?.remove());', js, flags=re.DOTALL)

js = js.replace("el.className = 'grid-stack-item';", "el.className = 'native-grid-card';")
js = re.sub(r"el\.setAttribute\('gs-(id|w|h)', '[^']*'\);", "", js)

js = js.replace("window.dashGrid.addWidget(el);", "grid.appendChild(el);")

with open(js_path, "w", encoding="utf-8") as f:
    f.write(js)

print("done")
