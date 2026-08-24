import json, re

with open('index.html', 'r', encoding='utf-8') as f:
    text = f.read()

for month in ['02', '03', '04', '05', '06']:
    # Match "2026-0X": [ ... ],
    pattern_data = r'"2026-' + month + r'":\s*\[.*?\](?:,\s*|\s*(?=\}))'
    text = re.sub(pattern_data, '', text, flags=re.DOTALL)
    
    # "2026-0X": { ... },
    pattern_rendas = r'"2026-' + month + r'":\s*\{.*?\}(?:,\s*|\s*(?=\}))'
    text = re.sub(pattern_rendas, '', text, flags=re.DOTALL)

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(text)
