#!/bin/bash

# Local deployment script for XTTS server with streaming support

echo "🚀 Deploying XTTS Server with Streaming Support"
echo "=============================================="

# Check if we're in the right directory
if [ ! -f "package.json" ] || [ ! -d "packages" ]; then
    echo "❌ Error: Must run from xtts-minimax-proxy root directory"
    exit 1
fi

# Build the project
echo "📦 Building server..."
npm run build

# Check if build succeeded
if [ $? -ne 0 ]; then
    echo "❌ Build failed"
    exit 1
fi

echo "✅ Build completed"

# Navigate to server directory
cd packages/server

# Check for .env file
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file..."
    cat > .env << EOF
# Server Configuration
PORT=8080
HOST=0.0.0.0
LOG_LEVEL=info

# Minimax Configuration
MINIMAX_API_KEY=${MINIMAX_API_KEY:-your_minimax_api_key}
MINIMAX_GROUP_ID=${MINIMAX_GROUP_ID:-your_group_id}

# API Keys (comma-separated)
AUTHORIZED_API_KEYS=${AUTHORIZED_API_KEYS:-test-key-123,xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI}

# Max concurrent connections
MAX_CONNECTIONS=10
EOF
    echo "⚠️  Please edit .env file with your Minimax credentials"
fi

# Create voice mapping if it doesn't exist
if [ ! -f "voice-mapping.json" ]; then
    echo "📝 Creating voice-mapping.json..."
    cat > voice-mapping.json << EOF
{
  "emma": "ada_audio_35737f2a-7db1-11f0-8b0b-fe2a4cfcd352",
  "fahd": "moss_audio_35736e9c-7d11-11f0-bb73-1e2a4cfcd245",
  "sophia": "luna_audio_35758cf8-7db8-11f0-b5a6-de2a4cfcd246",
  "alex": "alex_audio_35758cfa-7db8-11f0-b5a7-de2a4cfcd247",
  "sara": "sara_audio_35758cfc-7db8-11f0-b5a8-de2a4cfcd248"
}
EOF
fi

echo ""
echo "🎯 Server ready to start!"
echo ""
echo "To run the server:"
echo "  npm start"
echo ""
echo "To run with PM2:"
echo "  pm2 start npm --name xtts-server -- start"
echo ""
echo "To test streaming mode:"
echo "  node ../../diagnose-streaming.js"
echo ""
echo "Server will run on: ws://localhost:8080"
echo ""
echo "✨ Streaming mode features:"
echo "  - <500ms first audio chunk"
echo "  - Word-by-word streaming"
echo "  - PCM audio support"
echo "  - ElevenLabs compatible"

# Ask if should start now
read -p "Start server now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    npm start
fi