# ElevenLabs-Style Testing Guide for XTTS

This guide shows how to test XTTS to work exactly like ElevenLabs with the same low latency.

## Quick Test (5 minutes)

### 1. Install Dependencies
```bash
cd /home/ubuntu/xtts-minimax-proxy
npm install ws
```

### 2. Run the ElevenLabs-Style Test
```bash
# This simulates Jambonz and tests the streaming
node examples/elevenlabs-style-test.js
```

This test will:
- Stream text word-by-word with ~50ms between words
- Show first audio chunk latency (should be <500ms)
- Save PCM audio files you can play

### 3. Run Simple Client Test
```bash
# In another terminal
node examples/simple-elevenlabs-style-client.js
```

## Integration Test (Like Your Jambonz Setup)

### 1. Use the Drop-in Replacement

Replace your ElevenLabs handler with:
```javascript
const ttsStreamingXTTS = require('./xtts-exactly-like-elevenlabs');
```

The handler works EXACTLY like ElevenLabs:
- Same function signature
- Same message format
- Same keep-alive pattern
- Same streaming behavior

### 2. URL Format

Use this URL format (like ElevenLabs):
```
xtts?voice=fahd&language=ar&sampleRate=16000
```

### 3. Expected Behavior

| Feature | ElevenLabs | XTTS |
|---------|------------|------|
| Connection | Single WebSocket | Single WebSocket |
| Text Streaming | Word by word | Word by word |
| First Audio | <500ms | <500ms |
| Audio Format | PCM 16-bit | PCM 16-bit |
| Keep-alive | Every 10s | Every 10s |
| Auto-flush | On punctuation | On punctuation |

## Performance Test

Run this to measure latency:

```javascript
const startTime = Date.now();
let firstChunk = null;

// Send text
ws.send(JSON.stringify({
  type: 'stream',
  text: 'مرحبا'
}));

// Measure first audio
ws.on('message', (data) => {
  if (!firstChunk && data.length > 0) {
    firstChunk = Date.now();
    console.log(`Latency: ${firstChunk - startTime}ms`);
  }
});
```

## Real Jambonz Test

1. **Update your Jambonz app**:
```javascript
// Replace this line:
const ttsStreamingElevenlabs = require('./tts-streaming-elevenlabs');

// With this:
const ttsStreamingXTTS = require('./xtts-exactly-like-elevenlabs');
```

2. **No other changes needed!** The API is identical.

## Debugging

### Check latency:
```javascript
logger.info({ latency: Date.now() - startTime }, 'First chunk latency');
```

### Monitor messages:
```javascript
xttsSocket.on('message', (data) => {
  logger.debug({ data: data.toString() }, 'XTTS message');
});
```

### Test connection:
```bash
wscat -c "wss://xttsws.xcai.io"
> {"action":"connect","voice":"fahd","mode":"stream"}
< {"type":"ready"}
> {"action":"stream","text":"test "}
< {"type":"audio","data":{"audio":"base64..."}}
```

## Expected Results

✅ **Working correctly if you see:**
- First audio chunk in <500ms
- Continuous audio stream as you send text
- No buffering or waiting for complete sentences
- Audio plays smoothly without gaps

❌ **Issues to check:**
- Latency >1 second → Not using streaming mode
- Audio only after full text → Not streaming word-by-word
- Connection drops → Check keep-alive is working
- No audio → Check API key and voice configuration

## Side-by-Side Comparison

Run both ElevenLabs and XTTS to compare:

```javascript
// Terminal 1: ElevenLabs
node test-elevenlabs.js

// Terminal 2: XTTS  
node test-xtts.js

// Compare:
// - First chunk latency (both should be <500ms)
// - Audio quality (PCM 16kHz)
// - Streaming behavior (word by word)
```