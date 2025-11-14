#!/bin/bash

# Deploy streaming update to production server

echo "🚀 Deploying XTTS Streaming Update to Production"
echo "==============================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Ensure we're in the correct directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )"
cd "$SCRIPT_DIR"

# Build the project first
echo -e "${YELLOW}📦 Building project...${NC}"
npm run build

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Build failed${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Build successful${NC}"

# Navigate to server directory
cd packages/server

# Check current server process
echo -e "${YELLOW}🔍 Checking current server status...${NC}"

# Find process (adjust based on how your server runs)
if pgrep -f "node.*dist/index.js" > /dev/null; then
    echo -e "${YELLOW}⚠️  Server is currently running${NC}"
    SERVER_PID=$(pgrep -f "node.*dist/index.js")
    echo "   PID: $SERVER_PID"
fi

# Option 1: PM2 deployment
if command -v pm2 &> /dev/null; then
    echo -e "${GREEN}✅ PM2 detected${NC}"
    
    # Check if app exists in PM2
    if pm2 describe xtts-server &> /dev/null; then
        echo -e "${YELLOW}🔄 Restarting with PM2...${NC}"
        pm2 restart xtts-server
        pm2 save
        echo -e "${GREEN}✅ Server restarted with streaming support!${NC}"
    else
        echo -e "${YELLOW}📝 Creating PM2 process...${NC}"
        pm2 start npm --name xtts-server -- start
        pm2 save
        pm2 startup
        echo -e "${GREEN}✅ Server started with PM2!${NC}"
    fi
    
    echo ""
    echo "Check status with: pm2 status"
    echo "View logs with: pm2 logs xtts-server"
    
# Option 2: Systemd deployment
elif [ -f /etc/systemd/system/xtts-server.service ]; then
    echo -e "${GREEN}✅ Systemd service detected${NC}"
    echo -e "${YELLOW}🔄 Restarting systemd service...${NC}"
    
    sudo systemctl daemon-reload
    sudo systemctl restart xtts-server
    
    echo -e "${GREEN}✅ Service restarted!${NC}"
    echo ""
    echo "Check status with: sudo systemctl status xtts-server"
    echo "View logs with: sudo journalctl -u xtts-server -f"
    
# Option 3: Docker deployment
elif command -v docker &> /dev/null && [ -f ../../docker-compose.yml ]; then
    echo -e "${GREEN}✅ Docker detected${NC}"
    cd ../..
    
    echo -e "${YELLOW}🔄 Rebuilding and restarting Docker container...${NC}"
    docker-compose build --no-cache
    docker-compose up -d
    
    echo -e "${GREEN}✅ Docker container updated!${NC}"
    echo ""
    echo "Check status with: docker-compose ps"
    echo "View logs with: docker-compose logs -f xtts-server"
    
else
    # Manual restart
    echo -e "${YELLOW}⚠️  No process manager detected${NC}"
    
    if [ ! -z "$SERVER_PID" ]; then
        echo -e "${YELLOW}Stopping current server...${NC}"
        kill -TERM $SERVER_PID
        sleep 2
    fi
    
    echo -e "${YELLOW}Starting server manually...${NC}"
    nohup npm start > server.log 2>&1 &
    
    echo -e "${GREEN}✅ Server started in background${NC}"
    echo "View logs with: tail -f server.log"
fi

# Test the deployment
echo ""
echo -e "${YELLOW}🧪 Testing streaming support...${NC}"

# Wait for server to be ready
sleep 5

# Create test script inline
cat > /tmp/test-streaming.js << 'EOF'
const WebSocket = require('ws');
const ws = new WebSocket('wss://xttsws.xcai.io?apiKey=test-key-123');

ws.on('open', () => {
  console.log('Connected to server');
  ws.send(JSON.stringify({
    action: 'connect',
    voice: 'fahd',
    mode: 'stream'
  }));
});

ws.on('message', (data) => {
  const msg = JSON.parse(data);
  if (msg.type === 'ready') {
    console.log('✅ Streaming mode supported!');
    ws.close();
    process.exit(0);
  } else if (msg.type === 'error') {
    console.log('❌ Error:', msg.data.message);
    ws.close();
    process.exit(1);
  }
});

ws.on('error', (err) => {
  console.error('Connection error:', err.message);
  process.exit(1);
});

setTimeout(() => {
  console.log('Test timeout');
  process.exit(1);
}, 10000);
EOF

# Run test
node /tmp/test-streaming.js

if [ $? -eq 0 ]; then
    echo -e "${GREEN}"
    echo "========================================="
    echo "✅ DEPLOYMENT SUCCESSFUL!"
    echo "========================================="
    echo -e "${NC}"
    echo "Streaming mode is now active at wss://xttsws.xcai.io"
    echo ""
    echo "Features enabled:"
    echo "  • <500ms first audio chunk latency"
    echo "  • Word-by-word streaming"
    echo "  • PCM audio support"
    echo "  • ElevenLabs compatibility"
    echo ""
    echo "Test with SDK:"
    echo "  const client = new XTTSClient({ serverUrl: 'wss://xttsws.xcai.io', ... });"
    echo "  client.enableStreamingMode();"
    echo "  client.sendText('Hello world');"
else
    echo -e "${RED}"
    echo "========================================="
    echo "❌ DEPLOYMENT VERIFICATION FAILED"
    echo "========================================="
    echo -e "${NC}"
    echo "The server is running but streaming mode may not be working."
    echo "Check the server logs for errors."
fi

# Cleanup
rm -f /tmp/test-streaming.js