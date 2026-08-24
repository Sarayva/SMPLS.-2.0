import sys

try:
    import fitz # PyMuPDF
    doc = fitz.open('Nubank_2026-08-13 (1).pdf')
    for page in doc:
        lines = page.get_text("text").split('\n')
        for line in lines:
            if "limite" in line.lower() or "lim" in line.lower():
                print(line)
except Exception as e:
    print("fitz failed:", e)

try:
    import pdfplumber
    with pdfplumber.open('Nubank_2026-08-13 (1).pdf') as pdf:
        for page in pdf.pages:
            lines = page.extract_text().split('\n')
            for line in lines:
                if "limite" in line.lower():
                    print(line)
except Exception as e:
    print("pdfplumber failed:", e)
