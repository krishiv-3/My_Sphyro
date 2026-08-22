import httpx
from fastapi import HTTPException
from app.config import get_settings

async def generate(prompt: str) -> str:
    s=get_settings()
    url=f"https://generativelanguage.googleapis.com/v1beta/models/{s.gemini_model}:generateContent?key={s.gemini_api_key}"
    payload={"contents":[{"parts":[{"text":prompt}]}],"generationConfig":{"temperature":0.2,"topP":0.9,"maxOutputTokens":1200}}
    async with httpx.AsyncClient(timeout=45) as client:
        r=await client.post(url,json=payload)
    if r.status_code>=400:
        raise HTTPException(status_code=502,detail=f"Gemini request failed: {r.text[:250]}")
    data=r.json()
    try: return data["candidates"][0]["content"]["parts"][0]["text"].strip()
    except Exception as exc: raise HTTPException(status_code=502,detail="Unexpected Gemini response") from exc

async def document_answer(name: str, context: str, question: str) -> str:
    prompt=f'''You are MYSPHYRO Document Intelligence.
Answer ONLY from the supplied document context. Never invent facts, dates, names, requirements or amounts.
If the answer is absent, say exactly: "I couldn't find that information in {name}."
If asked to summarize, give useful insight: purpose/topic, key points, requirements, and important dates if present.
If asked for a deadline, state the deadline and what it refers to.
For any other question, answer specifically from the context.

DOCUMENT: {name}
CONTEXT:\n{context}
QUESTION: {question}'''
    return await generate(prompt)
