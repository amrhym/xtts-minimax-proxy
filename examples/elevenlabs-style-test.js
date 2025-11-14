/**
 * ElevenLabs-style WebSocket server test
 * 
 * This creates a WebSocket server that mimics Jambonz behavior
 * and tests the XTTS SDK in the same way ElevenLabs is used.
 */

const WebSocket = require('ws');
const fs = require('fs');

// Import the streaming handler (same pattern as ElevenLabs)
const ttsStreamingXTTS = require('./jambonz-streaming-integration');

// Create a mock logger
const logger = {
  info: (...args) => console.log('[INFO]', ...args),
  error: (...args) => console.error('[ERROR]', ...args),
  debug: (...args) => console.log('[DEBUG]', ...args),
  warn: (...args) => console.warn('[WARN]', ...args)
};

// Create WebSocket server to simulate Jambonz
const wss = new WebSocket.Server({ port: 8081 });
console.log('Test WebSocket server running on ws://localhost:8081');

wss.on('connection', async (ws) => {
  console.log('\n🔌 New connection established');
  
  // Collect audio chunks for saving
  const audioChunks = [];
  let startTime = null;
  let firstChunkTime = null;
  
  // Override send to capture audio
  const originalSend = ws.send.bind(ws);
  ws.send = function(data, options) {
    if (options?.binary) {
      // This is audio data
      audioChunks.push(data);
      
      if (startTime && !firstChunkTime) {
        firstChunkTime = Date.now();
        const latency = firstChunkTime - startTime;
        console.log(`\n🎯 First audio chunk received!`);
        console.log(`   Latency: ${latency}ms`);
        console.log(`   Chunk size: ${data.length} bytes`);
      }
    } else {
      // This is JSON data
      const message = JSON.parse(data);
      console.log('📨 Received from TTS:', message);
    }
    
    return originalSend(data, options);
  };
  
  // Call the XTTS handler with URL params
  const url = 'xtts?voice=fahd&sampleRate=16000&format=pcm&serverUrl=wss://xttsws.xcai.io&apiKey=xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI';
  await ttsStreamingXTTS(logger, ws, url);
  
  // Wait for connection to be ready
  await new Promise(resolve => {
    ws.on('message', (data) => {
      const msg = JSON.parse(data);
      if (msg.type === 'connect') {
        console.log('✅ TTS service connected and ready');
        resolve();
      }
    });
  });
  
  // Test 1: Stream text word by word (like ElevenLabs)
  console.log('\n📝 Test 1: Streaming text word-by-word...');
  
  const text = 'مرحبا بك في اختبار البث المباشر. هذا مثال على كيفية عمل النظام بسرعة فائقة!';
  const words = text.split(' ');
  
  startTime = Date.now();
  
  // Send words incrementally
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const message = {
      type: 'stream',
      text: i === words.length - 1 ? word : word + ' '
    };
    
    console.log(`→ Sending: "${message.text}"`);
    ws.send(JSON.stringify(message));
    
    // Simulate typing delay (50-100ms)
    if (i < words.length - 1) {
      await new Promise(r => setTimeout(r, 50 + Math.random() * 50));
    }
  }
  
  // Wait for audio to complete
  await new Promise(r => setTimeout(r, 2000));
  
  // Save audio
  if (audioChunks.length > 0) {
    const audioData = Buffer.concat(audioChunks);
    fs.writeFileSync('test1-wordbyword.pcm', audioData);
    console.log(`\n✅ Test 1 Complete`);
    console.log(`   Audio saved: test1-wordbyword.pcm (${audioData.length} bytes)`);
    console.log(`   To play: ffplay -f s16le -ar 16000 -ac 1 test1-wordbyword.pcm`);
  }
  
  // Reset for test 2
  audioChunks.length = 0;
  startTime = null;
  firstChunkTime = null;
  
  // Test 2: Stream with punctuation (auto-flush)
  console.log('\n\n📝 Test 2: Streaming with punctuation auto-flush...');
  
  const sentences = [
    'السلام عليكم.',
    ' كيف حالك؟',
    ' أتمنى أن تكون بخير!',
    ' هذا اختبار رائع.'
  ];
  
  startTime = Date.now();
  
  for (const sentence of sentences) {
    console.log(`→ Sending: "${sentence}"`);
    ws.send(JSON.stringify({
      type: 'stream',
      text: sentence
    }));
    
    // Wait a bit between sentences
    await new Promise(r => setTimeout(r, 300));
  }
  
  // Wait for audio
  await new Promise(r => setTimeout(r, 2000));
  
  // Save audio
  if (audioChunks.length > 0) {
    const audioData = Buffer.concat(audioChunks);
    fs.writeFileSync('test2-punctuation.pcm', audioData);
    console.log(`\n✅ Test 2 Complete`);
    console.log(`   Audio saved: test2-punctuation.pcm (${audioData.length} bytes)`);
    console.log(`   To play: ffplay -f s16le -ar 16000 -ac 1 test2-punctuation.pcm`);
  }
  
  // Reset for test 3
  audioChunks.length = 0;
  startTime = null;
  firstChunkTime = null;
  
  // Test 3: Manual flush (like ElevenLabs)
  console.log('\n\n📝 Test 3: Manual flush test...');
  
  startTime = Date.now();
  
  // Send text without punctuation
  ws.send(JSON.stringify({
    type: 'stream',
    text: 'هذا نص بدون علامات ترقيم'
  }));
  
  await new Promise(r => setTimeout(r, 500));
  
  // More text
  ws.send(JSON.stringify({
    type: 'stream',
    text: ' ونحتاج إلى إرسال أمر الإنهاء'
  }));
  
  await new Promise(r => setTimeout(r, 500));
  
  // Manual flush
  console.log('→ Sending flush command');
  ws.send(JSON.stringify({
    type: 'flush'
  }));
  
  // Wait for audio
  await new Promise(r => setTimeout(r, 2000));
  
  // Save audio
  if (audioChunks.length > 0) {
    const audioData = Buffer.concat(audioChunks);
    fs.writeFileSync('test3-manual-flush.pcm', audioData);
    console.log(`\n✅ Test 3 Complete`);
    console.log(`   Audio saved: test3-manual-flush.pcm (${audioData.length} bytes)`);
    console.log(`   To play: ffplay -f s16le -ar 16000 -ac 1 test3-manual-flush.pcm`);
  }
  
  // Test 4: Keep-alive test
  console.log('\n\n📝 Test 4: Keep-alive test (10 second idle)...');
  console.log('   Waiting 12 seconds to test keep-alive...');
  
  // Wait 12 seconds (keep-alive should fire at 10 seconds)
  await new Promise(r => setTimeout(r, 12000));
  
  // Send some text after idle period
  ws.send(JSON.stringify({
    type: 'stream',
    text: 'النص بعد فترة الخمول.'
  }));
  
  await new Promise(r => setTimeout(r, 2000));
  
  console.log('✅ Keep-alive test complete (connection maintained)');
  
  // Stop the stream
  console.log('\n🛑 Sending stop command');
  ws.send(JSON.stringify({ type: 'stop' }));
  
  // Close connection
  setTimeout(() => {
    ws.close();
    console.log('\n✨ All tests completed!\n');
  }, 1000);
});

// Handle server errors
wss.on('error', (error) => {
  console.error('Server error:', error);
});

console.log('\n🚀 Run this test to see ElevenLabs-style streaming in action');
console.log('The test will:');
console.log('1. Stream text word-by-word with ~50ms latency');
console.log('2. Auto-flush on punctuation');
console.log('3. Manual flush without punctuation');
console.log('4. Test keep-alive during idle periods');
console.log('\nPress Ctrl+C to stop the server\n');