import re

# Process index.html
with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

html = html.replace("colors: ['#ffffff']", "colors: ['#888888']")
html = html.replace("background: #1e2136; color: #ffffff;", "background: var(--card-bg); color: var(--text-main);")

# Replace various rgba with css variables
html = html.replace('rgba(255,255,255,0.05)', 'var(--glass-border)')
html = html.replace('rgba(255, 255, 255, 0.05)', 'var(--glass-border)')

html = html.replace('rgba(255,255,255,0.02)', 'var(--glass-border)')
html = html.replace('rgba(255, 255, 255, 0.02)', 'var(--glass-border)')

html = html.replace('rgba(255,255,255,0.03)', 'var(--input-bg)')
html = html.replace('rgba(255, 255, 255, 0.03)', 'var(--input-bg)')

html = html.replace('rgba(255,255,255,0.1)', 'var(--glass-border)')
html = html.replace('rgba(255, 255, 255, 0.1)', 'var(--glass-border)')

html = html.replace('rgba(255,255,255,0.15)', 'var(--glass-border)')
html = html.replace('rgba(255, 255, 255, 0.15)', 'var(--glass-border)')

html = html.replace('rgba(255,255,255,0.2)', 'var(--glass-border)')
html = html.replace('rgba(255, 255, 255, 0.2)', 'var(--glass-border)')

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)

# Process fatura_index.html just in case
try:
    with open('fatura_index.html', 'r', encoding='utf-8') as f:
        fhtml = f.read()
    
    fhtml = fhtml.replace("colors: ['#ffffff']", "colors: ['#888888']")
    fhtml = fhtml.replace('rgba(255,255,255,0.05)', 'var(--glass-border)')
    fhtml = fhtml.replace('rgba(255, 255, 255, 0.05)', 'var(--glass-border)')
    fhtml = fhtml.replace('rgba(255,255,255,0.1)', 'var(--glass-border)')
    fhtml = fhtml.replace('rgba(255, 255, 255, 0.1)', 'var(--glass-border)')

    with open('fatura_index.html', 'w', encoding='utf-8') as f:
        f.write(fhtml)
except:
    pass

# Process fatura_app.js
with open('fatura_app.js', 'r', encoding='utf-8') as f:
    js = f.read()

js = js.replace("textMain: '#ffffff'", "textMain: '#8b949e'")
js = js.replace("rgba(255,255,255,0.05)", "rgba(148,163,184,0.3)")
js = js.replace("rgba(255,255,255,0.1)", "rgba(148,163,184,0.3)")

with open('fatura_app.js', 'w', encoding='utf-8') as f:
    f.write(js)

print("Replacement complete.")
