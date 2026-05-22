import os
import asyncio
import logging
import requests
from datetime import datetime, timedelta
from typing import AsyncGenerator, Optional
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

import google.generativeai as genai
from google.generativeai.types import HarmCategory, HarmBlockThreshold
from groq import Groq
from backend.app import config

# Logger setup
logger = logging.getLogger("crisisai.ai_orchestrator")

class AIOrchestrator:
    """
    Orchestrates AI calls across Sarvam (Primary), Gemini (Fallback 1), and Groq (Fallback 2).
    Includes circuit breakers to prevent hanging on degraded services.
    """

    def __init__(self):
        # API Keys
        self.sarvam_api_key = os.getenv("SARVAM_API_KEY", "")
        self.gemini_api_key = config.GEMINI_API_KEY
        self.groq_api_key = config.GROQ_API_KEY

        # Groq config
        self.GROQ_FALLBACK_MODELS = [
            os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"),
            "llama-3.1-8b-instant",
            "gemma2-9b-it"
        ]

        # Initialize clients
        if self.gemini_api_key:
            genai.configure(api_key=self.gemini_api_key)
            
        self.groq_client = Groq(api_key=self.groq_api_key) if self.groq_api_key else None

        # Safety Settings for Gemini (Emergency context requires permissive safety)
        self.safety_settings = {
            HarmCategory.HARM_CATEGORY_HARASSMENT: HarmBlockThreshold.BLOCK_NONE,
            HarmCategory.HARM_CATEGORY_HATE_SPEECH: HarmBlockThreshold.BLOCK_NONE,
            HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT: HarmBlockThreshold.BLOCK_NONE,
            HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT: HarmBlockThreshold.BLOCK_NONE,
        }

        # Circuit Breaker states for each provider
        self.circuit_state = {
            "sarvam": {"failures": 0, "open": False, "opened_at": None},
            "gemini": {"failures": 0, "open": False, "opened_at": None}
        }
        self.FAILURE_THRESHOLD = 2
        self.CIRCUIT_TIMEOUT = 300  # 5 minutes

    def _check_circuit(self, provider: str) -> bool:
        """Returns True if circuit is OPEN (meaning we should skip this provider)."""
        state = self.circuit_state[provider]
        if not state["open"]:
            return False
            
        if state["opened_at"] and (datetime.now() - state["opened_at"]).total_seconds() > self.CIRCUIT_TIMEOUT:
            logger.warning(f"Circuit breaker reset for {provider}.")
            state["failures"] = 0
            state["open"] = False
            state["opened_at"] = None
            return False
            
        return True

    def _record_failure(self, provider: str):
        state = self.circuit_state[provider]
        state["failures"] += 1
        if state["failures"] >= self.FAILURE_THRESHOLD:
            state["open"] = True
            state["opened_at"] = datetime.now()
            logger.warning(f"Circuit breaker OPEN for {provider}. Bypassing for {self.CIRCUIT_TIMEOUT}s.")

    def _sarvam_generate(self, prompt: str) -> str:
        if not self.sarvam_api_key:
            raise RuntimeError("SARVAM_API_KEY missing")
            
        # Using Sarvam's completions endpoint
        url = "https://api.sarvam.ai/v1/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "api-subscription-key": self.sarvam_api_key,
            "Authorization": f"Bearer {self.sarvam_api_key}"
        }
        payload = {
            "model": "sarvam-105b", # Valid sarvam model based on docs
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.7,
            "max_tokens": 1024
        }
        
        # Adding a strict timeout for the primary orchestrator
        resp = requests.post(url, json=payload, headers=headers, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()

    def _gemini_generate(self, prompt: str, json_mode: bool = False) -> str:
        if not self.gemini_api_key:
            raise RuntimeError("GEMINI_API_KEY missing")
            
        model = genai.GenerativeModel("gemini-2.0-flash")
        config = {}
        if json_mode:
            config["response_mime_type"] = "application/json"

        response = model.generate_content(
            prompt,
            safety_settings=self.safety_settings,
            generation_config=config
        )
        return response.text

    def _groq_generate(self, prompt: str) -> str:
        if not self.groq_client:
            raise RuntimeError("GROQ_API_KEY missing")
            
        last_error = ""
        for current_model in self.GROQ_FALLBACK_MODELS:
            try:
                completion = self.groq_client.chat.completions.create(
                    model=current_model,
                    messages=[{"role": "user", "content": prompt}],
                    temperature=0.7,
                    max_tokens=1024,
                    timeout=10
                )
                return completion.choices[0].message.content.strip()
            except Exception as e:
                logger.warning(f"Groq {current_model} failed: {e}")
                last_error = str(e)
                
        raise RuntimeError(f"All Groq models failed: {last_error}")

    def generate(self, prompt: str, json_mode: bool = False) -> str:
        """Main orchestration logic: Sarvam -> Gemini -> Groq."""
        
        # 1. Try Sarvam (Primary for Multilingual)
        if not self._check_circuit("sarvam") and not json_mode:
            try:
                logger.info("Orchestrator: Attempting Sarvam AI...")
                return self._sarvam_generate(prompt)
            except Exception as e:
                logger.error(f"Orchestrator: Sarvam failed ({e})")
                self._record_failure("sarvam")
        
        # 2. Try Gemini (Fallback 1)
        if not self._check_circuit("gemini"):
            try:
                logger.info("Orchestrator: Attempting Gemini...")
                res = self._gemini_generate(prompt, json_mode)
                self.circuit_state["gemini"]["failures"] = 0 # Reset on success
                return res
            except Exception as e:
                logger.error(f"Orchestrator: Gemini failed ({e})")
                self._record_failure("gemini")
                
        # 3. Try Groq (Fallback 2 - Final)
        try:
            logger.info("Orchestrator: Attempting Groq...")
            return self._groq_generate(prompt)
        except Exception as e:
            logger.error(f"Orchestrator: ALL MODELS FAILED. {e}")
            raise RuntimeError("All AI providers failed.")

    async def stream_generate(self, prompt: str) -> AsyncGenerator[str, None]:
        """Streaming proxy wrapper."""
        # For simplicity and reliability in orchestration, we can yield 
        # the single chunk from the fastest available model, or implement true 
        # streaming if the SDK supports it. Here we use the block generate.
        try:
            full_response = self.generate(prompt)
            yield full_response
        except Exception:
            yield "Emergency system overloaded. Please call 112 immediately."
