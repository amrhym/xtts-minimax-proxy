# XTTS Streaming Mode - Low Latency Implementation

## Overview

The XTTS SDK now supports **streaming mode** for ultra-low latency text-to-speech synthesis. This mode maintains a persistent WebSocket connection and allows incremental text streaming, reducing first-audio-chunk latency from ~3 seconds to under 500ms.

## Key Features

- **Persistent Connection**: Single WebSocket connection for entire session
- **Incremental Streaming**: Send text word-by-word or sentence-by-sentence
- **Auto-flush on Punctuation**: Automatic synthesis triggers on `.!?`
- **PCM Audio Support**: 16-bit Linear PCM at 8kHz/16kHz for lower latency
- **Keep-alive Mechanism**: Maintains connection during idle periods

## Quick Start

### 1. Enable Streaming Mode

```javascript
const { XTTSClient } = require('xtts-sdk');

const client = new XTTSClient({
  apiKey: 'your-api-key',
  voice: 'fahd',
  audioFormat: {
    format: 'pcm',      // Use PCM for lowest latency
    sampleRate: 16000,  // 16kHz sample rate
    bitrate: 128000
  }
});

// Connect and enable streaming
await client.connect();
client.enableStreamingMode();

// Listen for streaming ready
client.on('streamingEnabled', () => {
  console.log('Ready for low-latency streaming!');
});
```

### 2. Stream Text Incrementally

```javascript
// Word-by-word streaming
client.sendText('Hello ');
client.sendText('world ');
client.sendText('!', true); // Force flush

// Sentence streaming (auto-flushes on punctuation)
client.sendText('This is the first sentence.');
client.sendText(' And this is the second!');
```

### 3. Handle Audio Output

```javascript
client.on('audioChunk', (chunk) => {
  // chunk.audio is a Buffer containing PCM audio
  // For 16kHz PCM: 16-bit signed little-endian
  audioPlayer.play(chunk.audio);
});
```

## Performance Metrics

| Mode | First Chunk Latency | Audio Format |
|------|-------------------|--------------|
| Standard (synthesize) | ~3000ms | MP3 |
| Streaming (PCM 16kHz) | <500ms | PCM |
| Streaming (PCM 8kHz) | <400ms | PCM |

## Jambonz Integration

See `examples/jambonz-streaming-integration.js` for a complete implementation that:
- Maintains persistent connection
- Handles incremental text from Jambonz
- Auto-flushes on punctuation
- Sends raw PCM audio back

## API Reference

### New Methods

#### `enableStreamingMode()`
Switches the client to streaming mode after connection.

```javascript
client.enableStreamingMode();
```

#### `sendText(text: string, flush?: boolean)`
Sends text for incremental synthesis.

```javascript
client.sendText('Hello world');     // Normal send
client.sendText('', true);           // Force flush
```

### New Events

#### `streamingEnabled`
Emitted when streaming mode is ready.

```javascript
client.on('streamingEnabled', () => {
  // Ready to send text
});
```

## Audio Formats

### PCM Configuration
```javascript
{
  format: 'pcm',
  sampleRate: 16000,  // or 8000
  bitrate: 128000     // or 64000
}
```

### Playing PCM Audio
```bash
# 16kHz PCM
ffplay -f s16le -ar 16000 -ac 1 audio.pcm

# 8kHz PCM  
ffplay -f s16le -ar 8000 -ac 1 audio.pcm
```

## Best Practices

1. **Use PCM format** for lowest latency
2. **Enable streaming mode** immediately after connection
3. **Send text incrementally** as it becomes available
4. **Let punctuation trigger flushes** for natural speech flow
5. **Implement keep-alive** for long-running connections

## Example: Real-time Dictation

```javascript
// Simulate real-time speech-to-text input
const words = text.split(' ');
for (const word of words) {
  client.sendText(word + ' ');
  await sleep(100); // Typing speed
}
```

## Troubleshooting

### High Latency
- Ensure streaming mode is enabled
- Use PCM format instead of MP3
- Check network latency to server

### No Audio Output
- Verify streaming mode is active
- Check audio format configuration
- Ensure text is being flushed

### Connection Drops
- Implement auto-reconnect
- Use keep-alive mechanism
- Monitor WebSocket state

## Migration Guide

From standard mode:
```javascript
// Old
const audio = await client.synthesize({ text: 'Hello' });

// New (streaming)
client.enableStreamingMode();
client.sendText('Hello');
```

## Version Requirements

- XTTS SDK: v1.1.0+
- Server: Streaming mode support
- Node.js: 14+