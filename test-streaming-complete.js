const { XTTSClient } = require('xtts-sdk');
const fs = require('fs');

/**
 * Complete test of streaming functionality
 * Tests both server and SDK together
 */

async function testStreaming() {
  console.log('🚀 Testing XTTS Streaming Mode\n');
  
  // Test configuration
  const config = {
    apiKey: 'test-key-123',  // Use your actual API key
    voice: 'fahd',
    serverUrl: 'ws://localhost:8081',  // Local test server
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000,
      bitrate: 128000
    }
  };
  
  console.log('Configuration:', config);
  
  // Create client
  const client = new XTTSClient(config);
  
  // Track metrics
  let connectionTime = null;
  let streamingEnabledTime = null;
  let firstChunkTime = null;
  let totalChunks = 0;
  let totalBytes = 0;
  const audioChunks = [];
  
  // Set up event handlers
  client.on('connected', () => {
    connectionTime = Date.now();
    console.log('✅ Connected to server');
    
    // Enable streaming mode
    console.log('📡 Enabling streaming mode...');
    client.enableStreamingMode();
  });
  
  client.on('streamingEnabled', () => {
    streamingEnabledTime = Date.now();
    const setupTime = streamingEnabledTime - connectionTime;
    console.log(`✅ Streaming mode enabled (setup time: ${setupTime}ms)`);
    
    // Start streaming test
    runStreamingTest();
  });
  
  client.on('audioChunk', (chunk) => {
    if (!firstChunkTime) {
      firstChunkTime = Date.now();
      const latency = firstChunkTime - streamingEnabledTime;
      console.log(`\n🎯 First audio chunk received!`);
      console.log(`   Latency: ${latency}ms`);
      console.log(`   Chunk size: ${chunk.audio.length} bytes`);
    }
    
    totalChunks++;
    totalBytes += chunk.audio.length;
    audioChunks.push(chunk.audio);
    process.stdout.write('.');
  });
  
  client.on('complete', (data) => {
    if (data.audio) {
      totalBytes += data.audio.length;
      audioChunks.push(data.audio);
    }
    console.log('\n✅ Streaming complete');
  });
  
  client.on('error', (error) => {
    console.error('❌ Error:', error);
    
    // Detailed error analysis
    if (error.message.includes('Invalid message format')) {
      console.error('\n⚠️  Server doesn\'t support streaming mode!');
      console.error('   Make sure you\'re running the updated server.');
    } else if (error.code === 401) {
      console.error('\n⚠️  Authentication failed!');
      console.error('   Check your API key:', config.apiKey);
    } else if (error.message.includes('ECONNREFUSED')) {
      console.error('\n⚠️  Server not running!');
      console.error('   Start the server first: npm start');
    }
  });
  
  client.on('disconnected', (code, reason) => {
    console.log(`\n📴 Disconnected: ${code} - ${reason}`);
    
    // Save audio if we got any
    if (audioChunks.length > 0) {
      const audioData = Buffer.concat(audioChunks);
      fs.writeFileSync('streaming-test-output.pcm', audioData);
      console.log(`\n💾 Audio saved: streaming-test-output.pcm`);
      console.log(`   Total size: ${audioData.length} bytes`);
      console.log(`   Total chunks: ${totalChunks}`);
      console.log(`   To play: ffplay -f s16le -ar 16000 -ac 1 streaming-test-output.pcm`);
    }
    
    process.exit(0);
  });
  
  // Streaming test function
  async function runStreamingTest() {
    console.log('\n📝 Starting streaming test...\n');
    
    // Test 1: Word-by-word streaming
    console.log('Test 1: Word-by-word streaming');
    const text = 'مرحبا بك في اختبار البث المباشر';
    const words = text.split(' ');
    
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const textToSend = i === words.length - 1 ? word : word + ' ';
      console.log(`→ Sending: "${textToSend}"`);
      
      try {
        client.sendText(textToSend);
      } catch (error) {
        console.error('Failed to send text:', error.message);
        return;
      }
      
      // Simulate typing speed
      await new Promise(r => setTimeout(r, 100));
    }
    
    // Test 2: Punctuation auto-flush
    console.log('\n\nTest 2: Punctuation auto-flush');
    await new Promise(r => setTimeout(r, 1000));
    
    const sentences = [
      'هذه الجملة الأولى.',
      ' والجملة الثانية!',
      ' هل هذا يعمل؟'
    ];
    
    for (const sentence of sentences) {
      console.log(`→ Sending: "${sentence}"`);
      client.sendText(sentence);
      await new Promise(r => setTimeout(r, 500));
    }
    
    // Test 3: Manual flush
    console.log('\n\nTest 3: Manual flush');
    await new Promise(r => setTimeout(r, 1000));
    
    client.sendText('نص بدون علامات ترقيم');
    await new Promise(r => setTimeout(r, 500));
    console.log('→ Sending flush command');
    client.sendText('', true);
    
    // Wait for all audio to arrive
    console.log('\n⏳ Waiting for audio completion...');
    await new Promise(r => setTimeout(r, 3000));
    
    // Disconnect
    console.log('\n👋 Test complete, disconnecting...');
    client.disconnect();
  }
  
  // Connect to start the test
  try {
    console.log('🔌 Connecting to server...');
    await client.connect();
  } catch (error) {
    console.error('❌ Failed to connect:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.error('\n📍 Make sure the server is running:');
      console.error('   cd packages/server');
      console.error('   npm start');
    }
    
    process.exit(1);
  }
}

// Run the test
testStreaming().catch(error => {
  console.error('Test failed:', error);
  process.exit(1);
});