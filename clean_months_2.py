import re
import json

with open("index.html", "r", encoding="utf-8") as f:
    text = f.read()

# Find let appData = { ... };
appData_match = re.search(r'let appData = (\{.*?\});\s*let appRendas = (\{.*?\});', text, re.DOTALL)
if appData_match:
    appData_str = appData_match.group(1)
    appRendas_str = appData_match.group(2)
    
    # Simple JSON loading may fail due to JS syntax differences (like trailing commas), 
    # but the format in the file seems strict JSON compatible? Let's check:
    try:
        appData_json = json.loads(appData_str)
        appRendas_json = json.loads(appRendas_str)
        
        # Filter keys
        new_appData = {k: v for k, v in appData_json.items() if k >= "2026-07"}
        new_appRendas = {k: v for k, v in appRendas_json.items() if k >= "2026-07"}
        
        # Format back
        new_appData_str = json.dumps(new_appData, indent=2, ensure_ascii=False)
        new_appRendas_str = json.dumps(new_appRendas, indent=2, ensure_ascii=False)
        
        # Replace
        new_text = text[:appData_match.start(1)] + new_appData_str + text[appData_match.end(1):appData_match.start(2)] + new_appRendas_str + text[appData_match.end(2):]
        
        with open("index.html", "w", encoding="utf-8") as f:
            f.write(new_text)
        print("Successfully updated with JSON parser!")
        
    except Exception as e:
        print("JSON parse failed. Falling back to regex filtering.")
        
        # Fallback to regex text processing
        # We want to remove any line matching "YYYY-MM" if it is < 2026-07
        # For simplicity, we can remove "2025-XX" and "2026-01" to "2026-06"
        def remove_months(t):
            months_to_remove = [f"2025-{str(i).zfill(2)}" for i in range(1, 13)] + [f"2026-0{i}" for i in range(1, 7)]
            for m in months_to_remove:
                pattern = r'"' + m + r'":\s*(?:\[|\{).*?(?:\]|\})(?:,\s*|\s*(?=\}))'
                t = re.sub(pattern, '', t, flags=re.DOTALL)
            return t
        
        new_text = remove_months(text)
        with open("index.html", "w", encoding="utf-8") as f:
            f.write(new_text)
        print("Fallback regex replacement complete!")
else:
    print("Match not found.")
