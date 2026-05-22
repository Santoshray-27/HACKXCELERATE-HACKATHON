import httpx
import os
import logging
from typing import List, Dict

logger = logging.getLogger(__name__)

async def fetch_shelters_for_chat(lat: float, lng: float) -> List[Dict[str, str]]:
    """
    Fetches nearby shelters using Google Places API (if key is set).
    Otherwise, uses OpenStreetMap (Overpass API) as a fallback.
    Returns a simplified list of dictionaries for the LLM to read easily.
    """
    shelters = []
    
    # 1. Try Google Places API
    google_api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if google_api_key:
        logger.info("Using Google Places API to find nearby safe zones...")
        try:
            url = f"https://maps.googleapis.com/maps/api/place/nearbysearch/json"
            params = {
                "location": f"{lat},{lng}",
                "radius": 3000, # 3km
                "type": "school|hindu_temple|mosque|church|local_government_office",
                "key": google_api_key
            }
            async with httpx.AsyncClient() as client:
                resp = await client.get(url, params=params, timeout=5.0)
                if resp.status_code == 200:
                    data = resp.json()
                    for result in data.get("results", [])[:3]: # Top 3
                        name = result.get("name")
                        vicinity = result.get("vicinity", "Nearby")
                        shelters.append({
                            "name": name,
                            "address": vicinity,
                            "source": "Google Places"
                        })
                    if shelters:
                        return shelters
        except Exception as e:
            logger.error(f"Google Places API failed: {e}")
            
    # 2. Fallback to OpenStreetMap (Overpass)
    logger.info("Using OpenStreetMap Overpass API fallback for safe zones...")
    overpass_query = f"""
    [out:json][timeout:5];
    (
      node["amenity"~"school|hospital|community_centre"](around:3000,{lat},{lng});
    );
    out body 3;
    """
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": overpass_query},
                timeout=5.0
            )
            if resp.status_code == 200:
                data = resp.json()
                for el in data.get("elements", []):
                    tags = el.get("tags", {})
                    name = tags.get("name")
                    if name:
                        shelters.append({
                            "name": name,
                            "address": tags.get("addr:full", "Local Public Facility"),
                            "source": "OpenStreetMap"
                        })
    except Exception as e:
        logger.error(f"Overpass API fetch failed: {e}")
        
    return shelters
