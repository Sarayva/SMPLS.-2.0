import os
from bs4 import BeautifulSoup
import re

filepath = r"C:\Users\Usuario\Desktop\analise fatura\index.html"

with open(filepath, "r", encoding="utf-8") as f:
    html = f.read()

soup = BeautifulSoup(html, "html.parser")
grid_stack = soup.find(class_="grid-stack")

if grid_stack:
    for item in grid_stack.find_all(class_="grid-stack-item"):
        content = item.find(class_="grid-stack-item-content")
        if content and content.has_attr("id"):
            # Set gs-id on wrapper so gridstack save/load works!
            item['gs-id'] = content['id']
            
            # optionally clean up left over inline styles like grid-column: span
            if content.has_attr('style'):
                style = content['style']
                style = re.sub(r'grid-column:(\s*)span\s*\d+;?', '', style)
                style = re.sub(r'grid-row:(\s*)span\s*\d+;?', '', style)
                content['style'] = style.strip()

with open(filepath, "w", encoding="utf-8") as f:
    f.write(str(soup))
