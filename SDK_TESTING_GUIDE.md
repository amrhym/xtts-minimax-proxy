# XTTS SDK Testing Guide

This guide covers how to test the XTTS SDK, especially the new streaming mode for low-latency synthesis.

## Prerequisites

1. **Install the SDK**:
```bash
npm install xtts-sdk@1.1.0
```

2. **Get an API Key**:
- Contact the server administrator for an API key
- Or use the test key: `xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI`

3. **Server URL**:
- Production: `wss://xttsws.xcai.io`
- Local testing: `ws://localhost:8080`

## Test 1: Basic Connection Test

```javascript
const { XTTSClient } = require('xtts-sdk');

async function testConnection() {
  const client = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd',
    serverUrl: 'wss://xttsws.xcai.io'
  });

  client.on('connected', () => {
    console.log('✅ Connected successfully');
  });

  client.on('error', (error) => {
    console.error('❌ Connection error:', error);
  });

  try {
    await client.connect();
    console.log('Connection test passed');
    client.disconnect();
  } catch (error) {
    console.error('Connection test failed:', error);
  }
}

testConnection();
```

## Test 2: Standard Synthesis (High Latency)

```javascript
const { XTTSClient } = require('xtts-sdk');
const fs = require('fs');

async function testStandardSynthesis() {
  const client = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd'
  });

  try {
    await client.connect();
    
    console.time('synthesis');
    const audio = await client.synthesize({
      text: 'مرحبا بك في اختبار تحويل النص إلى كلام'
    });
    console.timeEnd('synthesis');
    
    // Save audio
    fs.writeFileSync('standard-output.mp3', audio);
    console.log(`Audio saved: ${audio.length} bytes`);
    
    client.disconnect();
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testStandardSynthesis();
```

## Test 3: Streaming Mode (Low Latency)

```javascript
const { XTTSClient } = require('xtts-sdk');
const fs = require('fs');

async function testStreamingMode() {
  // Use PCM for lowest latency
  const client = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd',
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000,
      bitrate: 128000
    }
  });

  const audioChunks = [];
  let firstChunkTime = null;
  let startTime = null;

  client.on('connected', () => {
    console.log('Connected, enabling streaming mode...');
    client.enableStreamingMode();
  });

  client.on('streamingEnabled', () => {
    console.log('✅ Streaming mode active');
    
    // Start sending text
    startTime = Date.now();
    
    // Send text incrementally
    client.sendText('مرحبا ');
    setTimeout(() => client.sendText('بك '), 100);
    setTimeout(() => client.sendText('في '), 200);
    setTimeout(() => client.sendText('الاختبار.'), 300);
  });

  client.on('audioChunk', (chunk) => {
    if (!firstChunkTime) {
      firstChunkTime = Date.now();
      const latency = firstChunkTime - startTime;
      console.log(`🎯 First chunk latency: ${latency}ms`);
    }
    audioChunks.push(chunk.audio);
  });

  client.on('error', (error) => {
    console.error('Error:', error);
  });

  try {
    await client.connect();
    
    // Wait for streaming to complete
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Save PCM audio
    const pcmData = Buffer.concat(audioChunks);
    fs.writeFileSync('streaming-output.pcm', pcmData);
    console.log(`PCM audio saved: ${pcmData.length} bytes`);
    console.log('To play: ffplay -f s16le -ar 16000 -ac 1 streaming-output.pcm');
    
    client.disconnect();
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testStreamingMode();
```

## Test 4: Latency Comparison

```javascript
const { XTTSClient } = require('xtts-sdk');

async function compareLatency() {
  const testText = 'هذا نص تجريبي لقياس زمن الاستجابة';
  
  // Test 1: Standard Mode
  console.log('=== Testing Standard Mode ===');
  const standardClient = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd'
  });

  await standardClient.connect();
  
  const standardStart = Date.now();
  await standardClient.synthesize({ text: testText });
  const standardLatency = Date.now() - standardStart;
  
  console.log(`Standard mode total time: ${standardLatency}ms`);
  standardClient.disconnect();
  
  // Test 2: Streaming Mode
  console.log('\n=== Testing Streaming Mode ===');
  const streamingClient = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd',
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000
    }
  });

  let streamingFirstChunk = null;
  let streamingStart = null;
  
  streamingClient.on('connected', () => {
    streamingClient.enableStreamingMode();
  });
  
  streamingClient.on('streamingEnabled', () => {
    streamingStart = Date.now();
    streamingClient.sendText(testText);
  });
  
  streamingClient.on('audioChunk', () => {
    if (!streamingFirstChunk) {
      streamingFirstChunk = Date.now();
      const latency = streamingFirstChunk - streamingStart;
      console.log(`Streaming mode first chunk: ${latency}ms`);
    }
  });
  
  await streamingClient.connect();
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  console.log('\n📊 Results:');
  console.log(`Standard mode: ${standardLatency}ms`);
  console.log(`Streaming mode: ${streamingFirstChunk - streamingStart}ms`);
  console.log(`Improvement: ${Math.round((1 - (streamingFirstChunk - streamingStart) / standardLatency) * 100)}%`);
  
  streamingClient.disconnect();
}

compareLatency();
```

## Test 5: Real-time Typing Simulation

```javascript
const { XTTSClient } = require('xtts-sdk');

async function testRealTimeTyping() {
  const client = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd',
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000
    }
  });

  client.on('connected', () => {
    client.enableStreamingMode();
  });

  client.on('streamingEnabled', async () => {
    console.log('Simulating real-time typing...\n');
    
    const text = 'مرحبا بك في نظام تحويل النص إلى كلام. يمكنك سماع الصوت أثناء الكتابة!';
    
    // Simulate typing character by character
    let buffer = '';
    for (const char of text) {
      buffer += char;
      process.stdout.write(char);
      
      // Send complete words
      if (char === ' ' || char === '.' || char === '!' || char === '؟') {
        client.sendText(buffer);
        buffer = '';
      }
      
      // Typing delay
      await new Promise(r => setTimeout(r, 50 + Math.random() * 50));
    }
    
    // Send any remaining text
    if (buffer) {
      client.sendText(buffer, true);
    }
  });

  client.on('audioChunk', (chunk) => {
    // In real app, play audio here
    // audioPlayer.play(chunk.audio);
  });

  await client.connect();
  await new Promise(resolve => setTimeout(resolve, 10000));
  client.disconnect();
}

testRealTimeTyping();
```

## Test 6: PCM Format Testing

```javascript
const { XTTSClient } = require('xtts-sdk');
const { exec } = require('child_process');
const fs = require('fs');

async function testPCMFormats() {
  // Test different PCM configurations
  const configs = [
    { sampleRate: 8000, name: '8kHz' },
    { sampleRate: 16000, name: '16kHz' }
  ];

  for (const config of configs) {
    console.log(`\nTesting PCM ${config.name}...`);
    
    const client = new XTTSClient({
      apiKey: 'your-api-key',
      voice: 'fahd',
      audioFormat: {
        format: 'pcm',
        sampleRate: config.sampleRate,
        bitrate: 128000
      }
    });

    const audioChunks = [];
    
    client.on('audioChunk', (chunk) => {
      audioChunks.push(chunk.audio);
    });

    await client.connect();
    
    const audio = await client.synthesize({
      text: 'اختبار صوت بتردد ' + config.name
    });
    
    // Save and play
    const filename = `test-${config.name}.pcm`;
    fs.writeFileSync(filename, audio);
    console.log(`Saved: ${filename} (${audio.length} bytes)`);
    
    // Auto-play with ffplay
    exec(`ffplay -f s16le -ar ${config.sampleRate} -ac 1 ${filename} -autoexit -nodisp`, 
      (error) => {
        if (error) console.log('Install ffplay to auto-play audio');
      }
    );
    
    client.disconnect();
  }
}

testPCMFormats();
```

## Test 7: Error Handling

```javascript
const { XTTSClient } = require('xtts-sdk');

async function testErrorHandling() {
  // Test 1: Invalid API key
  console.log('Test 1: Invalid API key');
  const client1 = new XTTSClient({
    apiKey: 'invalid-key',
    voice: 'fahd'
  });

  client1.on('error', (error) => {
    console.log(`✅ Caught error: ${error.message}`);
  });

  try {
    await client1.connect();
  } catch (error) {
    console.log(`✅ Connection rejected: ${error.message}`);
  }

  // Test 2: Invalid voice
  console.log('\nTest 2: Invalid voice');
  const client2 = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'invalid-voice'
  });

  try {
    await client2.connect();
    await client2.synthesize({ text: 'test' });
  } catch (error) {
    console.log(`✅ Synthesis failed: ${error.message}`);
  }
  
  client2.disconnect();
}

testErrorHandling();
```

## Test 8: Memory Usage

```javascript
const { XTTSClient } = require('xtts-sdk');

async function testMemoryUsage() {
  const client = new XTTSClient({
    apiKey: 'your-api-key',
    voice: 'fahd',
    audioFormat: { format: 'pcm', sampleRate: 16000 }
  });

  // Monitor memory
  const initialMemory = process.memoryUsage().heapUsed / 1024 / 1024;
  console.log(`Initial memory: ${initialMemory.toFixed(2)} MB`);

  await client.connect();
  client.enableStreamingMode();

  // Stream lots of text
  client.on('streamingEnabled', () => {
    for (let i = 0; i < 100; i++) {
      client.sendText(`جملة رقم ${i}. `);
    }
  });

  // Check memory after streaming
  setTimeout(() => {
    const finalMemory = process.memoryUsage().heapUsed / 1024 / 1024;
    console.log(`Final memory: ${finalMemory.toFixed(2)} MB`);
    console.log(`Memory increase: ${(finalMemory - initialMemory).toFixed(2)} MB`);
    
    client.disconnect();
  }, 5000);
}

testMemoryUsage();
```

## Running All Tests

Create a test runner script:

```javascript
// run-all-tests.js
const tests = [
  'testConnection',
  'testStandardSynthesis', 
  'testStreamingMode',
  'compareLatency',
  'testRealTimeTyping',
  'testPCMFormats',
  'testErrorHandling',
  'testMemoryUsage'
];

async function runAllTests() {
  for (const test of tests) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`Running ${test}...`);
    console.log('='.repeat(50));
    
    try {
      // Import and run each test
      const testModule = require(`./${test}`);
      await testModule();
    } catch (error) {
      console.error(`Test ${test} failed:`, error);
    }
    
    // Wait between tests
    await new Promise(r => setTimeout(r, 2000));
  }
}

runAllTests();
```

## Expected Results

### Latency Benchmarks
- **Standard Mode**: 2000-3000ms to first audio
- **Streaming Mode (MP3)**: 500-800ms to first audio  
- **Streaming Mode (PCM)**: 300-500ms to first audio

### Audio Quality
- PCM 16kHz: Clear speech, suitable for telephony
- PCM 8kHz: Lower quality but minimal latency
- MP3: Best quality but higher latency

## Troubleshooting

### No Audio Output
1. Check API key is valid
2. Verify voice name exists
3. Ensure streaming mode is enabled
4. Check network connectivity

### High Latency
1. Use PCM format instead of MP3
2. Enable streaming mode before sending text
3. Send text incrementally, not all at once
4. Check server location/latency

### Connection Issues
1. Verify WebSocket URL
2. Check firewall/proxy settings
3. Ensure API key has correct format
4. Try with a simple test first

## Performance Tips

1. **Use streaming mode** for real-time applications
2. **Choose PCM format** for lowest latency
3. **Send text incrementally** as user types
4. **Enable auto-reconnect** for reliability
5. **Monitor memory usage** for long sessions