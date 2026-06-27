# ==============================================================================
# VECTOR STORE SERVICE MODULE (LIGHTWEIGHT VERSION)
# ==============================================================================

"""
This service builds and queries a lightweight text search index used for context retrieval.
It runs entirely in-memory with pure Python, eliminating torch and sentence-transformers
memory overhead (saving >1GB RAM) to prevent Out of Memory crashes on Render Free Tier.
"""

import json
import logging
from pathlib import Path
from typing import List, Optional
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document

from config import (
    LEARNING_DATA_DIR,
    CHATS_DATA_DIR,
    CHUNK_SIZE,
    CHUNK_OVERLAP,
)

logger = logging.getLogger("J.A.R.V.I.S")


# ==============================================================================
# LIGHTWEIGHT RETRIEVER CLASS
# ==============================================================================

class SimpleTextRetriever:
    """Lightweight text matching retriever that satisfies LangChain interface."""
    
    def __init__(self, documents: List[Document], k: int = 10):
        self.documents = documents
        self.k = k

    def invoke(self, query: str) -> List[Document]:
        """Rank chunks by term overlap count."""
        query_words = [w.lower() for w in query.split() if len(w) > 2]
        if not query_words:
            return self.documents[:self.k]
            
        scored_docs = []
        for doc in self.documents:
            content = doc.page_content.lower()
            score = 0
            for word in query_words:
                if word in content:
                    score += 3 + content.count(word) # Base match + frequency weight
            if score > 0:
                scored_docs.append((score, doc))
        
        # Sort by score descending and return top k
        scored_docs.sort(key=lambda x: x[0], reverse=True)
        return [doc for score, doc in scored_docs[:self.k]]

    def get_relevant_documents(self, query: str) -> List[Document]:
        """Backward compatibility for older LangChain versions."""
        return self.invoke(query)


# ==============================================================================
# VECTOR STORE SERVICE CLASS
# ==============================================================================

class VectorStoreService:
    """
    Builds an in-memory document index from learning_data .txt files and chats_data .json files,
    and provides a retriever to fetch the k most relevant chunks for a query.
    """

    def __init__(self):
        """Create the text splitter; vector_store holds list of chunked documents."""
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE,
            chunk_overlap=CHUNK_OVERLAP,
        )
        self.documents: List[Document] = []

    # --------------------------------------------------------------------------
    # LOAD DOCUMENTS FROM DISK
    # --------------------------------------------------------------------------

    def load_learning_data(self) -> List[Document]:
        """Read all .txt files in database/learning_data/ and return one Document per file."""
        documents = []
        for file_path in list(LEARNING_DATA_DIR.glob("*.txt")):
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    content = f.read().strip()
                    if content:
                        documents.append(Document(page_content=content, metadata={"source": str(file_path.name)}))
            except Exception as e:
                logger.warning(f"Could not load learning data file %s: %s", file_path, e)
        return documents

    def load_chat_history(self) -> List[Document]:
        """Load all .json files in database/chats_data/; turn each into one Document."""
        documents = []
        for file_path in list(CHATS_DATA_DIR.glob("*.json")):
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    chat_data = json.load(f)
                    messages = chat_data.get("messages", [])
                    chat_content = "\n".join([
                        f"{'User' if msg.get('role') == 'user' else 'Assistant'}: {msg.get('content', '')}"
                        for msg in messages
                    ])
                    if chat_content.strip():
                        documents.append(Document(page_content=chat_content, metadata={"source": f"chat_{file_path.stem}"}))
            except Exception as e:
                logger.warning(f"Could not load chat history file %s: %s", file_path, e)
        return documents

    # --------------------------------------------------------------------------
    # BUILD INDEX
    # --------------------------------------------------------------------------

    def create_vector_store(self):
        """Load learning_data + chats_data, chunk them, and cache them in memory."""
        learning_docs = self.load_learning_data()
        chat_docs = self.load_chat_history()
        all_documents = learning_docs + chat_docs

        if not all_documents:
            self.documents = [Document(page_content="No data available yet.")]
        else:
            self.documents = self.text_splitter.split_documents(all_documents)
            
        logger.info(f"Built lightweight index with {len(self.documents)} document chunks.")

    def save_vector_store(self):
        """Mock method for backward compatibility."""
        pass

    # --------------------------------------------------------------------------
    # RETRIEVER FOR CONTEXT
    # --------------------------------------------------------------------------

    def get_retriever(self, k: int = 10):
        """Return a retriever that fetches the k most similar chunks for a query string."""
        return SimpleTextRetriever(self.documents, k=k)