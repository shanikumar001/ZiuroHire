"""
RESUME INTELLIGENCE AGENT
==========================

Handles resume upload, text extraction (PDF/DOCX), structured data parsing
via LLM, and embedding generation. Uses the same Groq multi-key rotation
as the existing GroqService.
"""

import json
import logging
import uuid
from typing import Optional

from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate

from config import GROQ_API_KEYS, GROQ_MODEL
from app.prompts.resume_parse_prompt import RESUME_PARSE_PROMPT
from app.services.groq_service import GroqService

logger = logging.getLogger("ZiuroHire.ResumeAgent")


class ResumeAgent:
    """
    Resume Intelligence Agent.
    Extracts text from PDF/DOCX, parses into structured data via LLM,
    and generates embeddings for semantic search.
    """

    def __init__(self, groq_service: GroqService):
        """Store reference to GroqService for LLM calls."""
        self.groq_service = groq_service
        logger.info("ResumeAgent initialized")

    def parse_pdf(self, file_bytes: bytes) -> str:
        """Extract text from PDF bytes using PyPDF2."""
        try:
            import io
            from PyPDF2 import PdfReader

            reader = PdfReader(io.BytesIO(file_bytes))
            text_parts = []
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text)

            text = "\n".join(text_parts).strip()
            if not text:
                raise ValueError("No text could be extracted from the PDF")
            logger.info("Extracted %d characters from PDF (%d pages)", len(text), len(reader.pages))
            return text
        except ImportError:
            raise RuntimeError("PyPDF2 is required for PDF parsing. Install: pip install PyPDF2")
        except Exception as e:
            logger.error("PDF extraction failed: %s", e)
            raise ValueError(f"Invalid or corrupted PDF file: {str(e)}")

    def parse_docx(self, file_bytes: bytes) -> str:
        """Extract text from DOCX bytes using python-docx."""
        try:
            import io
            from docx import Document

            doc = Document(io.BytesIO(file_bytes))
            text_parts = []
            for para in doc.paragraphs:
                if para.text.strip():
                    text_parts.append(para.text)

            # Also extract text from tables
            for table in doc.tables:
                for row in table.rows:
                    for cell in row.cells:
                        if cell.text.strip():
                            text_parts.append(cell.text.strip())

            text = "\n".join(text_parts).strip()
            if not text:
                raise ValueError("No text could be extracted from the DOCX")
            logger.info("Extracted %d characters from DOCX", len(text))
            return text
        except ImportError:
            raise RuntimeError("python-docx is required for DOCX parsing. Install: pip install python-docx")
        except Exception as e:
            logger.error("DOCX extraction failed: %s", e)
            raise ValueError(f"Invalid or corrupted DOCX file (must be a valid Word document): {str(e)}")

    def parse_image(self, file_bytes: bytes, mime_type: str = "image/png") -> str:
        """
        Extract text from a resume image using Groq's vision-capable model.
        Encodes the image as base64 and sends it to the LLM with a prompt
        to extract all visible text content.
        """
        import base64
        import requests

        image_b64 = base64.b64encode(file_bytes).decode("utf-8")

        # Use the first available Groq API key
        api_key = GROQ_API_KEYS[0] if GROQ_API_KEYS else ""
        if not api_key:
            raise RuntimeError("No Groq API key available for vision processing")

        # Vision-capable model on Groq
        vision_model = "meta-llama/llama-4-scout-17b-16e-instruct"

        payload = {
            "model": vision_model,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                "You are an expert OCR system. Extract ALL visible text from this resume image. "
                                "Preserve the structure as much as possible: headings, bullet points, dates, "
                                "contact information, skills, experience entries, education, etc. "
                                "Return ONLY the extracted text, nothing else. Do not add commentary."
                            ),
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{mime_type};base64,{image_b64}",
                            },
                        },
                    ],
                }
            ],
            "max_tokens": 4096,
            "temperature": 0.1,
        }

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        try:
            resp = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                json=payload,
                headers=headers,
                timeout=60,
            )
            resp.raise_for_status()
            data = resp.json()
            text = data["choices"][0]["message"]["content"].strip()

            if not text:
                raise ValueError("No text could be extracted from the image")

            logger.info("Extracted %d characters from image via vision model", len(text))
            return text

        except requests.exceptions.HTTPError as e:
            logger.error("Vision API HTTP error: %s — %s", e, resp.text if resp else "")
            raise ValueError(f"Failed to process image via AI vision: {str(e)}")
        except Exception as e:
            logger.error("Image text extraction failed: %s", e)
            raise ValueError(f"Could not extract text from image: {str(e)}")

    def extract_structured_data(self, resume_text: str) -> dict:
        """
        Use LLM to parse raw resume text into structured JSON data.
        Returns a dict matching the ResumeData schema.
        """
        try:
            prompt_text = RESUME_PARSE_PROMPT.format(resume_text=resume_text[:15000])  # Limit input size

            prompt = ChatPromptTemplate.from_messages([
                ("human", prompt_text),
            ], template_format="mustache")

            response = self.groq_service._invoke_llm(prompt, [], prompt_text[:200])

            # Parse JSON from response
            parsed = self._extract_json(response)
            parsed["raw_text"] = resume_text
            return parsed

        except Exception as e:
            logger.error("Failed to extract structured data: %s", e)
            # Return minimal data on failure
            return {
                "raw_text": resume_text,
                "name": "",
                "summary": "Failed to parse resume automatically. Please review manually.",
                "skills": [],
                "experience": [],
                "education": [],
                "projects": [],
                "certifications": [],
                "achievements": [],
                "leadership": [],
                "languages": [],
            }

    def _extract_json(self, text: str) -> dict:
        """Extract JSON from LLM response, handling markdown code blocks."""
        # Remove markdown code blocks if present
        cleaned = text.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        elif cleaned.startswith("```"):
            cleaned = cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            # Try to find JSON object in the text
            start = cleaned.find("{")
            end = cleaned.rfind("}") + 1
            if start >= 0 and end > start:
                try:
                    return json.loads(cleaned[start:end])
                except json.JSONDecodeError:
                    pass
            logger.warning("Failed to parse JSON from LLM response, returning empty dict")
            return {}

    def parse_csv(self, file_bytes: bytes) -> str:
        """Extract text from CSV bytes."""
        import csv
        import io
        try:
            text_stream = io.StringIO(file_bytes.decode("utf-8"))
        except UnicodeDecodeError:
            text_stream = io.StringIO(file_bytes.decode("latin-1"))
        
        try:
            reader = csv.reader(text_stream)
            rows = []
            for row in reader:
                rows.append(", ".join(row))
            return "\n".join(rows).strip()
        except Exception as e:
            logger.error("CSV extraction failed: %s", e)
            raise ValueError(f"Invalid or corrupted CSV file: {str(e)}")

    def parse_json(self, file_bytes: bytes) -> str:
        """Extract text from JSON bytes."""
        try:
            data = json.loads(file_bytes.decode("utf-8"))
        except UnicodeDecodeError:
            data = json.loads(file_bytes.decode("latin-1"))
        return json.dumps(data, indent=2)

    def parse_text(self, file_bytes: bytes) -> str:
        """Extract text from raw text bytes."""
        try:
            return file_bytes.decode("utf-8").strip()
        except UnicodeDecodeError:
            return file_bytes.decode("latin-1").strip()

    def parse_xlsx(self, file_bytes: bytes) -> str:
        """Extract text from XLSX bytes using openpyxl."""
        try:
            import io
            import openpyxl
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
            text_parts = []
            for sheet in wb.worksheets:
                text_parts.append(f"--- Sheet: {sheet.title} ---")
                for row in sheet.iter_rows(values_only=True):
                    row_vals = [str(val) for val in row if val is not None]
                    if row_vals:
                        text_parts.append(" | ".join(row_vals))
            return "\n".join(text_parts).strip()
        except Exception as e:
            logger.error("XLSX extraction failed: %s", e)
            raise ValueError(f"Invalid or corrupted XLSX file: {str(e)}")

    def parse_file(self, file_bytes: bytes, ext: str, mime_type: str = "") -> str:
        """Parse file content based on extension."""
        ext = ext.lower()
        if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tiff"}:
            return self.parse_image(file_bytes, mime_type or f"image/{ext[1:]}")
        elif ext == ".pdf":
            return self.parse_pdf(file_bytes)
        elif ext == ".docx":
            return self.parse_docx(file_bytes)
        elif ext == ".xlsx":
            return self.parse_xlsx(file_bytes)
        elif ext == ".csv":
            return self.parse_csv(file_bytes)
        elif ext == ".json":
            return self.parse_json(file_bytes)
        elif ext in {".txt", ".text", ".tsv", ".xml", ".html", ".htm", ".md", ".markdown", ".yaml", ".yml"}:
            return self.parse_text(file_bytes)
        else:
            # Fallback text decoder
            try:
                text = file_bytes.decode("utf-8").strip()
                if text:
                    return text
            except Exception:
                pass
            raise ValueError(f"Unsupported or unparseable file format: {ext}")
