import re

# 1. READ ORIGINAL FILES
with open('fatura_app.js', 'r', encoding='utf-8') as f:
    js_code = f.read()

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# 2. RESTORE index.html
# The html currently has the embedded script. We need to replace that huge block back with src.
# Fortunately, we know exactly where it was. It's after init(); </script>
# Let's just use regex to rip out everything between the last init(); </script> and </body>
match = re.search(r'(init\(\);\s*</script>).*?(</body>)', html, re.DOTALL)
if match:
    new_html = html[:match.start(1)] + match.group(1) + '\n<script src="fatura_app.js?v=3"></script>\n' + match.group(2) + html[match.end(2):]
    with open('index.html', 'w', encoding='utf-8') as f:
        f.write(new_html)

# 3. WRAP fatura_app.js in IIFE
# Let's ensure it's not already wrapped.
if not js_code.strip().startswith('(function() {'):
    js_code = "(function() {\n" + js_code + "\n})();"
    with open('fatura_app.js', 'w', encoding='utf-8') as f:
        f.write(js_code)

print("Restoration and IIFE wrap complete.")
