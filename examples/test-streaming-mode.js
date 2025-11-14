const { XTTSClient } = require('xtts-sdk');

/**
 * Test script for streaming mode with latency measurements
 */
async function testStreamingMode() {
  console.log('Testing XTTS Streaming Mode for Low Latency\n');

  const client = new XTTSClient({
    apiKey: 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI',
    voice: 'fahd',
    serverUrl: 'wss://xttsws.xcai.io',
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000,
      bitrate: 128000
    }
  });

  // Track performance metrics
  let firstChunkTime = null;
  let synthesisStartTime = null;
  let totalAudioBytes = 0;
  let chunkCount = 0;

  // Event handlers
  client.on('connected', () => {
    console.log('✓ Connected to XTTS server');
  });

  client.on('streamingEnabled', () => {
    console.log('✓ Streaming mode enabled');
  });

  client.on('audioChunk', (chunk) => {
    chunkCount++;
    totalAudioBytes += chunk.audio.length;
    
    if (synthesisStartTime && !firstChunkTime) {
      firstChunkTime = Date.now();
      const latency = firstChunkTime - synthesisStartTime;
      console.log(`\n🎯 First chunk latency: ${latency}ms`);
      console.log(`   Chunk size: ${chunk.audio.length} bytes`);
    }
    
    process.stdout.write('.');
  });

  client.on('complete', (data) => {
    if (data.audio) {
      totalAudioBytes += data.audio.length;
    }
    console.log('\n✓ Synthesis complete');
    console.log(`  Total audio: ${totalAudioBytes} bytes`);
    console.log(`  Chunks received: ${chunkCount}`);
  });

  client.on('error', (error) => {
    console.error('✗ Error:', error.message);
  });

  try {
    // Connect to server
    await client.connect();
    
    // Enable streaming mode
    client.enableStreamingMode();
    
    // Wait a moment for streaming to be ready
    await new Promise(resolve => setTimeout(resolve, 100));
    
    console.log('\n📝 Starting incremental text streaming...\n');
    
    // Simulate real-time text input (word by word)
    const text = 'مرحبا بك في نظام تحويل النص إلى كلام. هذا اختبار للبث المباشر بزمن تأخير منخفض.';
    const words = text.split(' ');
    
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const isLastWord = i === words.length - 1;
      
      // Track timing for first word
      if (i === 0) {
        synthesisStartTime = Date.now();
      }
      
      // Send word with space (except last word)
      const textToSend = isLastWord ? word : word + ' ';
      console.log(`Sending: "${textToSend}"`);
      
      // Send text
      client.sendText(textToSend);
      
      // Simulate typing delay (50-150ms between words)
      if (!isLastWord) {
        await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));
      }
    }
    
    // Final flush to ensure all text is synthesized
    console.log('\nSending flush...');
    client.sendText('', true);
    
    // Wait for synthesis to complete
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test 2: Punctuation-based auto-flush
    console.log('\n\n--- Test 2: Punctuation-based streaming ---\n');
    
    synthesisStartTime = null;
    firstChunkTime = null;
    totalAudioBytes = 0;
    chunkCount = 0;
    
    const sentences = [
      'هذه الجملة الأولى.',
      ' والجملة الثانية!',
      ' هل هذا سؤال؟',
      ' نعم، إنه كذلك.'
    ];
    
    for (const sentence of sentences) {
      if (!synthesisStartTime) {
        synthesisStartTime = Date.now();
      }
      
      console.log(`Sending: "${sentence}"`);
      client.sendText(sentence);
      
      // Auto-flush happens on punctuation
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    // Wait for final synthesis
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    console.log('\n✅ All tests completed');
    
  } catch (error) {
    console.error('Test failed:', error);
  } finally {
    client.disconnect();
  }
}

// Run the test
testStreamingMode().catch(console.error);