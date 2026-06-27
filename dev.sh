#!/bin/bash

# ZiuroHire Project Runner
# Runs both FastAPI backend and Vite frontend concurrently.

# Function to handle script termination
cleanup() {
    echo ""
    echo "Stopping all services..."
    kill $(jobs -p)
    exit
}

trap cleanup SIGINT SIGTERM

echo "--- Starting ZiuroHire Project ---"

# Start Backend
echo "Starting Backend (Python)..."
if [ -d ".venv" ]; then
    (cd backend && ../.venv/bin/python3 run.py) &
else
    # Fallback to system python if venv is missing
    (cd backend && python3 run.py) &
fi

# Start Frontend
echo "Starting Frontend (Vite)..."
# We try pnpm first, then npm.
(cd frontend && (pnpm dev || npm run dev || npm dev)) &

echo "Services are starting. Press Ctrl+C to stop both."
echo "Backend: http://localhost:8000"
echo "Frontend: http://localhost:5173"

# Wait for background processes
wait
