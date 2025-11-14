# Low-Latency Streaming Implementation Guide

## Problem Analysis

The current implementation has high latency (3 seconds) because:

1. **Multiple Synthesis Requests**: Each text chunk creates a new synthesis request
2. **Connection Overhead**: New WebSocket connections for each synthesis
3. **No Persistent Sessions**: The connection pattern doesn't match real-time streaming requirements

## Solution: Persistent Connection with Incremental Text Streaming

### Key Differences from ElevenLabs Pattern

ElevenLabs maintains:
- **Single WebSocket connection** per call
- **Incremental text streaming** (word-by-word)
- **Continuous audio output** without waiting for complete sentences
- **Keep-alive mechanism** (sending spaces every 10 seconds)

### Recommended Implementation Changes

## 1. Server-Side: Add Persistent Session Support

```typescript
// In server.ts, add session management
interface StreamingSession {
  clientId: string;
  minimaxWs: WebSocket;
  isStreaming: boolean;
  audioFormat: AudioSetting;
}

const streamingSessions = new Map<string, StreamingSession>();
```

## 2. Update Protocol to Support Streaming Mode

```typescript
// In types.ts
export interface ClientMessage {
  action: ClientAction | 'stream' | 'flush';
  voice: string;
  text?: string;
  requestId?: string;
  audioFormat?: {
    format?: 'mp3' | 'pcm';
    sampleRate?: 8000 | 16000 | 32000;
    bitrate?: 64000 | 128000;
  };
  mode?: 'single' | 'stream'; // Add streaming mode
}
```

## 3. PCM Audio Format Support

### For PCM Output:
```typescript
// When client requests PCM format
const audioFormat = {
  format: 'pcm',
  sampleRate: 16000, // or 8000
  bitrate: 128000,
  channel: 1
};
```

### Handle PCM Data:
```typescript
// In ProtocolTranslator
if (audioFormat.format === 'pcm') {
  // PCM data is raw binary, not hex-encoded
  // Send directly without hex conversion
  const pcmBuffer = message.data.audio; // Raw PCM data
  return pcmBuffer;
}
```

## 4. Improved Client Implementation for Jambonz

```javascript
const { XTTSClient } = require('xtts-sdk');

const ttsStreamingXTTS = async(logger, socket, url) => {
  // Parse parameters
  const params = url.split('?')[1]?.split('&').reduce((acc, curr) => {
    const [key, value] = curr.split('=');
    acc[key] = decodeURIComponent(value);
    return acc;
  }, {}) || {};

  const {
    voice = 'fahd',
    sampleRate = '16000',
    format = 'pcm', // Use PCM for lower latency
    serverUrl = 'wss://xttsws.xcai.io',
    apiKey = process.env.XTTS_API_KEY
  } = params;

  // Configure for PCM output
  const audioFormat = {
    format: format,
    sampleRate: parseInt(sampleRate),
    bitrate: 128000
  };

  // Create persistent XTTS client
  const xttsClient = new XTTSClient({
    apiKey,
    voice,
    serverUrl,
    audioFormat,
    connectionTimeout: 15000,
    autoReconnect: true
  });

  // Buffer for text accumulation
  let textBuffer = '';
  let flushTimer = null;
  
  // Auto-flush based on punctuation
  const shouldFlush = (text) => {
    return /[.!?。！？]/.test(text);
  };

  // Keep-alive mechanism
  let keepAliveInterval = null;

  // Setup event handlers
  xttsClient.on('connected', () => {
    logger.info('XTTS client connected in streaming mode');
    
    // Send connection info to jambonz
    socket.send(JSON.stringify({
      type: 'connect',
      data: {
        sample_rate: audioFormat.sampleRate,
        base64_encoding: false,
        audio_format: audioFormat.format
      }
    }));

    // Start keep-alive
    keepAliveInterval = setInterval(() => {
      if (textBuffer.length === 0) {
        // Send space to keep connection alive
        xttsClient.sendText(' ');
      }
    }, 10000);
  });

  xttsClient.on('audioChunk', (chunk) => {
    // Send raw audio directly for PCM
    socket.send(chunk, { binary: true });
  });

  xttsClient.on('error', (error) => {
    logger.error({error}, 'XTTS streaming error');
    socket.send(JSON.stringify({error: error.message}));
  });

  // Connect to XTTS
  await xttsClient.connect();

  // Handle jambonz messages
  socket.on('message', async(data, isBinary) => {
    if (!isBinary) {
      const obj = JSON.parse(data.toString());
      const {type} = obj;

      switch (type) {
        case 'stream':
          const {text} = obj;
          textBuffer += text;
          
          // Auto-flush on punctuation
          if (shouldFlush(textBuffer)) {
            xttsClient.sendText(textBuffer);
            textBuffer = '';
          } else {
            // Set timer for delayed flush
            clearTimeout(flushTimer);
            flushTimer = setTimeout(() => {
              if (textBuffer.length > 0) {
                xttsClient.sendText(textBuffer);
                textBuffer = '';
              }
            }, 200); // 200ms delay
          }
          break;
          
        case 'flush':
          if (textBuffer.length > 0) {
            xttsClient.sendText(textBuffer);
            textBuffer = '';
          }
          break;
          
        case 'stop':
          clearInterval(keepAliveInterval);
          xttsClient.disconnect();
          socket.close();
          break;
      }
    }
  });

  // Cleanup on socket close
  socket.on('close', () => {
    clearInterval(keepAliveInterval);
    clearTimeout(flushTimer);
    xttsClient.disconnect();
  });
};

module.exports = ttsStreamingXTTS;
```

## 5. SDK Enhancement for Streaming Mode

Add new method to XTTSClient:

```typescript
// In XTTSClient.ts
public sendText(text: string): void {
  if (!this.connected) {
    throw new Error('Not connected');
  }
  
  const message = {
    action: 'speak',
    text: text,
    mode: 'stream'
  };
  
  this.ws.send(JSON.stringify(message));
}
```

## 6. Testing PCM Format

```javascript
// Test with 16-bit PCM at 16kHz
const client = new XTTSClient({
  apiKey: 'your-api-key',
  voice: 'fahd',
  audioFormat: {
    format: 'pcm',
    sampleRate: 16000,
    bitrate: 128000
  }
});

// Test with 16-bit PCM at 8kHz
const client8k = new XTTSClient({
  apiKey: 'your-api-key',
  voice: 'fahd',
  audioFormat: {
    format: 'pcm',
    sampleRate: 8000,
    bitrate: 64000
  }
});
```

## Expected Latency Improvements

1. **First audio chunk**: < 500ms (from ~3 seconds)
2. **Continuous streaming**: Real-time word-by-word synthesis
3. **PCM format**: Eliminates MP3 decoding overhead
4. **Persistent connection**: No connection setup delay

## Implementation Priority

1. **High Priority**: Server-side streaming session support
2. **High Priority**: SDK sendText() method for incremental streaming
3. **Medium Priority**: PCM format validation with Minimax
4. **Low Priority**: Advanced buffering strategies

This implementation will achieve ElevenLabs-like performance with sub-second latency.