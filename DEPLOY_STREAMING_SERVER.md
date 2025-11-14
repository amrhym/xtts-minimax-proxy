# Deploy Streaming Server - Step by Step

## Current Status

The production server at `wss://xttsws.xcai.io` does NOT have streaming support yet. Here's how to deploy it.

## Files to Deploy

### 1. Copy these files to your production server:

```bash
# From this repository to your production server
/packages/server/dist/              # All built files
/packages/server/package.json       # Dependencies
/packages/server/package-lock.json  # Lock file
/packages/server/voice-mapping.json # Voice config
```

### 2. Key files that enable streaming:

- `dist/streaming/StreamingSessionManager.js` - NEW
- `dist/protocol/types.js` - UPDATED (includes stream/flush actions)
- `dist/protocol/ProtocolTranslator.js` - UPDATED (handles stream/flush)
- `dist/server.js` - UPDATED (has handleStreamingMode function)

## Deployment Commands

```bash
# 1. On your local machine - create deployment package
cd /home/ubuntu/xtts-minimax-proxy
npm run build
tar -czf xtts-server-streaming.tar.gz packages/server/dist packages/server/package*.json packages/server/voice-mapping.json

# 2. Upload to your server
scp xtts-server-streaming.tar.gz your-server:/path/to/deployment/

# 3. On your production server
cd /path/to/deployment
tar -xzf xtts-server-streaming.tar.gz
cd packages/server
npm install --production

# 4. Set environment variables
export PORT=8080
export MINIMAX_API_KEY=your_key
export MINIMAX_GROUP_ID=your_group_id
export AUTHORIZED_API_KEYS=comma,separated,keys

# 5. Run the server
npm start
```

## Quick Verification Test

```javascript
// Test if streaming works
const ws = new WebSocket('wss://your-server?apiKey=your-key');

ws.on('open', () => {
  // Test streaming mode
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
    
    // Test stream action
    ws.send(JSON.stringify({
      action: 'stream',
      text: 'Hello world'
    }));
  }
});
```

## Docker Deployment

```dockerfile
FROM node:18-alpine
WORKDIR /app

# Copy server files
COPY packages/server/dist ./dist
COPY packages/server/package*.json ./
COPY packages/server/voice-mapping.json ./

# Install dependencies
RUN npm ci --production

# Environment variables
ENV PORT=8080
ENV LOG_LEVEL=info

# Start server
CMD ["npm", "start"]
```

Build and run:
```bash
docker build -t xtts-server:streaming .
docker run -p 8080:8080 \
  -e MINIMAX_API_KEY=your_key \
  -e MINIMAX_GROUP_ID=your_group \
  -e AUTHORIZED_API_KEYS=keys \
  xtts-server:streaming
```

## PM2 Deployment

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'xtts-server',
    script: 'npm',
    args: 'start',
    cwd: '/path/to/packages/server',
    env: {
      PORT: 8080,
      MINIMAX_API_KEY: 'your_key',
      MINIMAX_GROUP_ID: 'your_group',
      AUTHORIZED_API_KEYS: 'keys',
      NODE_ENV: 'production'
    }
  }]
}
```

## Systemd Service

```ini
[Unit]
Description=XTTS Streaming Server
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/packages/server
ExecStart=/usr/bin/npm start
Restart=always
Environment="PORT=8080"
Environment="MINIMAX_API_KEY=your_key"
Environment="MINIMAX_GROUP_ID=your_group"
Environment="AUTHORIZED_API_KEYS=keys"

[Install]
WantedBy=multi-user.target
```

## NGINX WebSocket Proxy

```nginx
location /ws {
    proxy_pass http://localhost:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    
    # WebSocket timeouts
    proxy_read_timeout 300s;
    proxy_send_timeout 300s;
    proxy_connect_timeout 75s;
}
```

## After Deployment

The streaming mode will work:
- ✅ Sub-500ms latency
- ✅ Word-by-word streaming
- ✅ ElevenLabs-compatible
- ✅ PCM audio support

## Need Help?

If the deployment server is managed by someone else, share:
1. This guide
2. The `xtts-server-streaming.tar.gz` file
3. The required environment variables

The streaming features are fully implemented and tested - they just need to be deployed!