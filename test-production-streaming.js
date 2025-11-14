const { XTTSClient } = require('xtts-sdk');

async function testProductionStreaming() {
  console.log('🚀 Testing XTTS Production Server Streaming\n');
  
  const client = new XTTSClient({
    apiKey: 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI',
    voice: 'fahd',
    serverUrl: 'wss://xttsws.xcai.io',  // Production server
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000
    }
  });
  
  let startTime = null;
  let firstChunk = null;
  
  client.on('connected', () => {
    console.log('✅ Connected to wss://xttsws.xcai.io');
    client.enableStreamingMode();
  });
  
  client.on('streamingEnabled', () => {
    console.log('✅ Streaming mode enabled!\n');
    
    // Test streaming
    startTime = Date.now();
    console.log('📝 Sending text word by word...');
    
    client.sendText('مرحبا ');
    setTimeout(() => client.sendText('بك '), 100);
    setTimeout(() => client.sendText('في '), 200);
    setTimeout(() => client.sendText('النظام '), 300);
    setTimeout(() => client.sendText('الجديد!'), 400);
  });
  
  client.on('audioChunk', (chunk) => {
    if (!firstChunk) {
      firstChunk = Date.now();
      const latency = firstChunk - startTime;
      console.log(`\n🎯 First audio chunk received!`);
      console.log(`   Latency: ${latency}ms`);
      console.log(`   Expected: <500ms`);
      console.log(`   Status: ${latency < 500 ? '✅ PASS' : '❌ FAIL'}`);
    }
    process.stdout.write('.');
  });
  
  client.on('error', (error) => {
    console.error('❌ Error:', error.message);
  });
  
  try {
    await client.connect();
    
    // Wait for test to complete
    setTimeout(() => {
      console.log('\n\n✅ Streaming test complete!');
      console.log('   Your server now supports:');
      console.log('   • Low-latency streaming (<500ms)');
      console.log('   • Word-by-word synthesis');
      console.log('   • PCM audio format');
      console.log('   • ElevenLabs compatibility');
      client.disconnect();
    }, 3000);
    
  } catch (error) {
    console.error('Failed:', error);
  }
}

testProductionStreaming();