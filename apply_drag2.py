with open(r'c:\Users\Usuario\Desktop\analise fatura\index.html', 'r', encoding='utf-8') as f:
    text = f.read()

# Fix literal \n and change to fa-grip-vertical
wrong_tag = r'\n            <i class="fa-solid fa-grip drag-handle" title="Segure para reordenar"></i>'
right_tag = '\n            <i class="fa-solid fa-grip-vertical drag-handle" title="Segure para reordenar"></i>'
text = text.replace(wrong_tag, right_tag)

# Make opacity visible by default in css so they can find it
text = text.replace('font-size: 1.1rem;\n      opacity: 0;', 'font-size: 1.1rem;\n      opacity: 0.3;')

# Ensure Crédito a Retornar gets the id and grip
# Actually let's just find that card specifically by title="Soma..."
old_limite = '<div class="glass-card dash-metric col-span-1 row-span-1"\n            style="background: linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)); border: 1px solid var(--glass-border); cursor: default;"\n            title="Soma de todas as parcelas futuras que retornarão ao seu limite.">'
new_limite = '<div class="glass-card dash-metric col-span-1 row-span-1" id="card-retornar"\n            style="background: linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)); border: 1px solid var(--glass-border); cursor: default;"\n            title="Soma de todas as parcelas futuras que retornarão ao seu limite.">' + right_tag

text = text.replace(old_limite, new_limite)

with open(r'c:\Users\Usuario\Desktop\analise fatura\index.html', 'w', encoding='utf-8') as f:
    f.write(text)

print("Fix applied")
