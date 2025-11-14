# Server Deployment Guide - Streaming Mode Support

## ⚠️ Current Status

- ✅ SDK v1.1.0 published with streaming API
- ❌ Production server (wss://xttsws.xcai.io) doesn't have streaming support yet
- ❌ Server returns "Invalid message format" for streaming commands

## What Needs to be Deployed

The server needs these updates to support streaming mode:

### 1. **New Files**
- `src/streaming/StreamingSessionManager.ts` - Manages persistent connections
- `examples/xtts-exactly-like-elevenlabs.js` - ElevenLabs-compatible handler

### 2. **Updated Files**
- `src/protocol/types.ts` - Added 'stream' and 'flush' actions
- `src/protocol/ProtocolTranslator.ts` - Handles new streaming actions
- `src/server.ts` - Integrated streaming mode handler

### 3. **Key Changes**
```typescript
// New actions supported
export type ClientAction = 'connect' | 'speak' | 'disconnect' | 'stream' | 'flush';

// Streaming mode in messages
interface ClientMessage {
  // ...
  mode?: 'single' | 'stream';
}
```

## Deployment Steps

### Option 1: Quick Local Test

1. **Build the server**:
```bash
cd /home/ubuntu/xtts-minimax-proxy
npm run build
```

2. **Run locally**:
```bash
cd packages/server
npm start
```

3. **Test with local URL**:
```javascript
const client = new XTTSClient({
  apiKey: 'your-api-key',
  voice: 'fahd',
  serverUrl: 'ws://localhost:8080'  // Local server
});
```

### Option 2: Deploy to Production

1. **Build the server**:
```bash
cd /home/ubuntu/xtts-minimax-proxy
npm run build
```

2. **Deploy files**:
```bash
# Copy these to your production server:
packages/server/dist/
packages/server/package.json
packages/server/package-lock.json
```

3. **Install and run**:
```bash
npm install --production
npm start
```

## Testing Streaming Mode

### 1. **Verify server supports streaming**:
```bash
# Connect and test
wscat -c "ws://localhost:8080?apiKey=your-api-key"

# Send connect with streaming mode
> {"action":"connect","voice":"fahd","mode":"stream"}

# Should receive ready
< {"type":"ready","data":{"message":"Streaming mode enabled"}}

# Send streaming text
> {"action":"stream","text":"Hello "}
> {"action":"stream","text":"world!"}

# Should receive audio chunks immediately
< {"type":"audio","data":{"audio":"base64..."}}
```

### 2. **Test with SDK**:
```javascript
const { XTTSClient } = require('xtts-sdk');

async function testStreaming() {
  const client = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd',
    serverUrl: 'ws://localhost:8080',  // Your server
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000
    }
  });

  let connected = false;

  client.on('connected', () => {
    console.log('Connected');
    connected = true;
    client.enableStreamingMode();
  });

  client.on('streamingEnabled', () => {
    console.log('✅ Streaming mode active');
    // Now it should work!
    client.sendText('Hello ');
    client.sendText('world!');
  });

  client.on('error', (error) => {
    console.error('Error:', error);
  });

  await client.connect();
}
```

## Docker Deployment

If using Docker:

```dockerfile
FROM node:18-alpine
WORKDIR /app

# Copy built files
COPY packages/server/dist ./dist
COPY packages/server/package*.json ./

# Install production deps
RUN npm ci --production

# Run
CMD ["npm", "start"]
```

## Environment Variables

Make sure these are set:
```bash
PORT=8080
HOST=0.0.0.0
MINIMAX_API_KEY=your_minimax_key
MINIMAX_GROUP_ID=your_group_id
AUTHORIZED_API_KEYS=key1,key2,key3
```

## Verification Checklist

After deployment, verify:

- [ ] Server accepts `mode: 'stream'` in connect
- [ ] Server recognizes `action: 'stream'`
- [ ] Server recognizes `action: 'flush'`
- [ ] No "Invalid message format" errors
- [ ] Audio chunks arrive <500ms
- [ ] Keep-alive maintains connection

## Fallback: Use Standard Mode

Until the server is updated, use standard synthesis:

```javascript
// This still works with current server
const audio = await client.synthesize({
  text: 'Your text here'
});
```

## Next Steps

1. Deploy the updated server code
2. Test streaming mode locally first
3. Deploy to production
4. Update the serverUrl in your code

The streaming mode will work once the server is updated with the new code!