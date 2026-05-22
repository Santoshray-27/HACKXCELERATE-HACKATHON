import asyncio
import logging
from playwright.async_api import async_playwright
import groq
import pathlib
import os
from datetime import datetime, timezone
import uuid
from dotenv import load_dotenv

# Load env to get Firebase setup and Gemini API key
env_path = pathlib.Path(__file__).parent.parent.parent / '.env'
load_dotenv(dotenv_path=env_path)
logger = logging.getLogger("live_shelter_scraper")
logging.basicConfig(level=logging.INFO)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
groq_client = groq.Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

# Firebase setup
from firebase_admin import credentials, firestore, initialize_app, get_app

def get_db():
    try:
        app = get_app()
    except ValueError:
        cred = credentials.Certificate(os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "firebase_service_account.json"))
        app = initialize_app(cred)
    return firestore.client()

async def scrape_news(city: str):
    logger.info(f"Scraping live news for city: {city}")
    results = []
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            page = await browser.new_page()
            
            # Navigate to TOI
            search_url = f"https://timesofindia.indiatimes.com/city/{city.lower()}"
            await page.goto(search_url, wait_until="domcontentloaded")
            await page.wait_for_timeout(3000)
            
            # Extract text from the page body
            elements = await page.locator("div").all_inner_texts()
            # Just grab the largest blocks of text to send to Gemini
            for el in elements:
                if len(el) > 100:
                    results.append(el)
                    if len(results) >= 5:
                        break
                    
            await browser.close()
    except Exception as e:
        logger.error(f"Playwright scraping failed: {e}")
        
    return results

def extract_shelter_with_groq(text_data: list, city: str):
    if not groq_client or not text_data:
        return []
        
    # Join and truncate to ~10,000 chars (approx 3000 tokens) to stay within limit
    combined_text = " ".join(text_data)[:10000]
        
    prompt = f"""
    You are an emergency response AI. I will provide recent news headlines from {city} regarding disasters.
    Extract any mentioned relief camps, temporary shelters, or rescue centers.
    
    News Data:
    {combined_text}
    
    Return a valid JSON array of objects. ONLY return the JSON, no markdown formatting.
    Format:
    [
      {{
        "name": "Name of the shelter/camp",
        "address": "Approximate address or area mentioned",
        "latitude": 19.0760, // approximate float latitude for {city}
        "longitude": 72.8777, // approximate float longitude for {city}
        "facilities": ["food", "medical"] // inferred
      }}
    ]
    If none found, return [].
    """
    
    try:
        completion = groq_client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1
        )
        
        import json
        raw_text = completion.choices[0].message.content.strip()
        if raw_text.startswith("```json"):
            raw_text = raw_text[7:-3]
        elif raw_text.startswith("```"):
            raw_text = raw_text[3:-3]
            
        shelters = json.loads(raw_text)
        return shelters
    except Exception as e:
        logger.error(f"Groq extraction failed: {e}")
        return []

async def run_live_scraper(city: str):
    db = get_db()
    
    news_headlines = await scrape_news(city)
    
    if not news_headlines:
        logger.info("No news found to scrape.")
        return
        
    logger.info(f"Found {len(news_headlines)} headlines. Sending to Groq for extraction...")
    extracted_shelters = extract_shelter_with_groq(news_headlines, city)
    
    if not extracted_shelters:
        logger.info("Groq found no actionable shelters in the text.")
        return
        
    logger.info(f"Groq extracted {len(extracted_shelters)} shelters! Saving to Firestore...")
    
    for s in extracted_shelters:
        shelter_id = str(uuid.uuid4())
        doc_data = {
            "id": shelter_id,
            "name": s.get("name", "AI Scraped Shelter"),
            "type": "scraped_camp",
            "latitude": float(s.get("latitude", 0)),
            "longitude": float(s.get("longitude", 0)),
            "address": s.get("address", "Unknown"),
            "district": city,
            "state": "Unknown",
            "total_capacity": 500,
            "current_occupancy": 0,
            "available_capacity": 500,
            "contact_person": "AI Scraper Bot",
            "contact_phone": "N/A",
            "status": "open",
            "facilities": s.get("facilities", []),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        db.collection("shelters").document(shelter_id).set(doc_data)
        logger.info(f"Saved: {doc_data['name']}")

if __name__ == "__main__":
    asyncio.run(run_live_scraper("Mumbai"))
