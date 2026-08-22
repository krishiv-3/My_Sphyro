from __future__ import annotations
import io, math, re
from pathlib import Path
from pypdf import PdfReader
from docx import Document as DocxDocument


def task_priority_score(priority: str, importance: int, duration: int, deadline_text: str = "") -> int:
    p = {"high":30,"medium":18,"low":8}.get(priority,10)
    importance_score = max(1,min(5,importance))*8
    duration_score = max(0,20-max(5,duration)/10)
    d = (deadline_text or "").lower()
    deadline_score = 35 if "today" in d else 28 if "tomorrow" in d else 15
    return min(99, round((p+importance_score+duration_score+deadline_score)/1.2))


def classify_expense(title: str) -> str:
    text = title.lower()
    rules = {
        "Food":["food","lunch","dinner","breakfast","cafe","coffee","restaurant","snack"],
        "Transport":["bus","uber","ola","taxi","metro","fuel","petrol","auto"],
        "Education":["book","notebook","course","fees","college","stationery","exam"],
        "Entertainment":["netflix","movie","spotify","game","concert"],
        "Shopping":["amazon","flipkart","shopping","clothes","shoes"],
        "Bills":["electricity","internet","recharge","bill","wifi","mobile"],
    }
    for category, words in rules.items():
        if any(w in text for w in words): return category
    return "Other"


def is_spending_anomaly(amount: float, historical: list[float]) -> bool:
    vals=[float(v) for v in historical if v is not None]
    if len(vals)<4: return False
    mean=sum(vals)/len(vals)
    std=math.sqrt(sum((x-mean)**2 for x in vals)/len(vals))
    return amount > mean + 2*max(std, mean*0.15)


def extract_text(filename: str, content: bytes) -> str:
    ext=Path(filename).suffix.lower()
    if ext==".pdf":
        reader=PdfReader(io.BytesIO(content))
        return "\n\n".join((p.extract_text() or "") for p in reader.pages).strip()
    if ext==".docx":
        doc=DocxDocument(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs).strip()
    if ext==".txt": return content.decode("utf-8",errors="ignore").strip()
    if ext in {".png",".jpg",".jpeg",".webp"}:
        try:
            from PIL import Image
            import pytesseract
            return pytesseract.image_to_string(Image.open(io.BytesIO(content))).strip()
        except Exception: return ""
    return ""

DATE_PATTERNS=[
    re.compile(r"\b(?:0?[1-9]|[12]\d|3[01])[-/.](?:0?[1-9]|1[0-2])[-/.](?:20)?\d{2}\b"),
    re.compile(r"\b(?:0?[1-9]|[12]\d|3[01])\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+20\d{2}\b",re.I),
]

def extract_dates(text: str) -> list[str]:
    found=[]
    for pat in DATE_PATTERNS:
        for x in pat.findall(text or ""):
            if x not in found: found.append(x)
    return found[:20]


def summary(text: str) -> str:
    clean=re.sub(r"\s+"," ",text or "").strip()
    if not clean: return "No extractable text was found in this document."
    s=re.split(r"(?<=[.!?])\s+",clean)
    return " ".join(s[:5])[:1200]


def chunks(text: str, size: int=1800, overlap: int=250) -> list[str]:
    clean=re.sub(r"\s+"," ",text or "").strip()
    out=[]; start=0
    while start<len(clean):
        end=min(len(clean),start+size); out.append(clean[start:end])
        if end==len(clean): break
        start=max(0,end-overlap)
    return out


def retrieve(text: str, question: str, limit: int=5) -> list[str]:
    cs=chunks(text)
    if not cs: return []
    q={w for w in re.findall(r"[A-Za-z0-9]+",question.lower()) if len(w)>2}
    scored=[]
    for c in cs:
        terms=set(re.findall(r"[A-Za-z0-9]+",c.lower()))
        scored.append((len(q&terms),c))
    scored.sort(key=lambda x:x[0],reverse=True)
    selected=[c for score,c in scored[:limit] if score>0]
    return selected or cs[:min(limit,len(cs))]
