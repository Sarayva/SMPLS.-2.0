import re

with open('fatura_app.js', 'r', encoding='utf-8') as f:
    js_code = f.read()

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Replace all forms of <script src="fatura_app.js..."></script>
html = re.sub(r'<script src="fatura_app\.js[^>]*></script>', '<script>\n' + js_code.replace('\\', '\\\\') + '\n</script>', html)

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)
print('Inlined fatura_app.js directly into index.html')
