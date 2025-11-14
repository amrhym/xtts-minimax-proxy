/**
 * Simple client showing how to use XTTS exactly like ElevenLabs
 * 
 * This demonstrates the key pattern:
 * 1. Single WebSocket connection for entire session
 * 2. Stream text as it arrives
 * 3. Get audio chunks immediately
 */

const WebSocket = require('ws');
const fs = require('fs');

// Configuration (like ElevenLabs URL construction)
const config = {
  voice: 'fahd',
  format: 'pcm',
  sampleRate: 16000,
  apiKey: 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI'
};

// Build URL with parameters (like ElevenLabs)
const url = `wss://xttsws.xcai.io?` + 
  `voice=${config.voice}&` +
  `format=${config.format}&` +
  `sampleRate=${config.sampleRate}&` +
  `apiKey=${config.apiKey}`;

console.log('🔌 Connecting to XTTS (ElevenLabs style)...');

// Create WebSocket connection
const ws = new WebSocket(url);

// Track performance
let synthesisStartTime = null;
let firstChunkTime = null;
const audioChunks = [];

// Connection opened
ws.on('open', () => {
  console.log('✅ Connected to XTTS');
  
  // Send initial configuration (like ElevenLabs)
  ws.send(JSON.stringify({
    action: 'connect',
    voice: config.voice,
    mode: 'stream',  // Enable streaming mode
    audioFormat: {
      format: config.format,
      sampleRate: config.sampleRate
    }
  }));
  
  // Keep-alive timer (like ElevenLabs)
  const keepAlive = setInterval(() => {
    ws.send(JSON.stringify({ 
      action: 'stream',
      text: ' ' 
    }));
  }, 10000);
  
  // Clean up on close
  ws.on('close', () => clearInterval(keepAlive));
});

// Handle messages
ws.on('message', (data) => {
  try {
    const message = JSON.parse(data);
    
    switch (message.type) {
      case 'ready':
        console.log('✅ Ready for streaming');
        
        // Start streaming text immediately (like ElevenLabs)
        startStreaming();
        break;
        
      case 'audio':
        // Audio chunk received
        if (synthesisStartTime && !firstChunkTime) {
          firstChunkTime = Date.now();
          const latency = firstChunkTime - synthesisStartTime;
          console.log(`\n🎯 First chunk latency: ${latency}ms`);
        }
        
        // Decode base64 audio
        const audioBuffer = Buffer.from(message.data.audio, 'base64');
        audioChunks.push(audioBuffer);
        process.stdout.write('.');
        break;
        
      case 'complete':
        // Final chunk
        if (message.data?.audio) {
          const finalBuffer = Buffer.from(message.data.audio, 'base64');
          audioChunks.push(finalBuffer);
        }
        console.log('\n✅ Streaming complete');
        saveAudio();
        break;
        
      case 'error':
        console.error('❌ Error:', message.data);
        break;
    }
  } catch (err) {
    // Binary audio data (if server sends raw PCM)
    audioChunks.push(data);
    if (synthesisStartTime && !firstChunkTime) {
      firstChunkTime = Date.now();
      const latency = firstChunkTime - synthesisStartTime;
      console.log(`\n🎯 First chunk latency: ${latency}ms (raw PCM)`);
    }
  }
});

// Stream text exactly like ElevenLabs
function startStreaming() {
  console.log('\n📝 Streaming text (ElevenLabs style)...\n');
  
  const text = 'مرحبا بك في نظام تحويل النص إلى كلام. هذا يعمل تماما مثل إيليفن لابز!';
  const words = text.split(' ');
  
  synthesisStartTime = Date.now();
  
  // Send words one by one (like ElevenLabs)
  let index = 0;
  const streamInterval = setInterval(() => {
    if (index < words.length) {
      const word = words[index];
      const textToSend = index === words.length - 1 ? word : word + ' ';
      
      console.log(`→ Streaming: "${textToSend}"`);
      
      // Send text chunk (exactly like ElevenLabs)
      ws.send(JSON.stringify({
        action: 'stream',
        text: textToSend
      }));
      
      index++;
    } else {
      // Done streaming
      clearInterval(streamInterval);
      
      // Optional: send flush to ensure all audio is generated
      ws.send(JSON.stringify({
        action: 'flush'
      }));
    }
  }, 100); // 100ms between words (typing speed)
}

// Save the audio
function saveAudio() {
  if (audioChunks.length > 0) {
    const audioData = Buffer.concat(audioChunks);
    const filename = 'elevenlabs-style-output.pcm';
    
    fs.writeFileSync(filename, audioData);
    console.log(`\n💾 Audio saved: ${filename}`);
    console.log(`   Size: ${audioData.length} bytes`);
    console.log(`   Duration: ~${(audioData.length / (config.sampleRate * 2)).toFixed(1)}s`);
    console.log(`\n🔊 To play the audio:`);
    console.log(`   ffplay -f s16le -ar ${config.sampleRate} -ac 1 ${filename}`);
  }
  
  // Close connection
  setTimeout(() => {
    ws.close();
    process.exit(0);
  }, 1000);
}

// Error handling
ws.on('error', (error) => {
  console.error('WebSocket error:', error);
});

ws.on('close', () => {
  console.log('\n👋 Connection closed');
});

console.log('\nThis example shows:');
console.log('1. Single persistent WebSocket (like ElevenLabs)');
console.log('2. Stream text word-by-word as you type');
console.log('3. Receive audio chunks with <500ms latency');
console.log('4. Keep-alive to maintain connection\n');