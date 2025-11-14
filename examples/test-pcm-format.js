const { XTTSClient } = require('xtts-sdk');
const fs = require('fs');

async function testPCMFormat() {
  // Test 16-bit PCM at 16kHz
  console.log('Testing 16-bit PCM at 16kHz...');
  const client16k = new XTTSClient({
    apiKey: 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI',
    voice: 'fahd',
    serverUrl: 'wss://xttsws.xcai.io',
    audioFormat: {
      format: 'pcm',
      sampleRate: 16000,
      bitrate: 128000
    }
  });

  try {
    await client16k.connect();
    console.log('Connected with PCM 16kHz format');

    // Test synthesis
    const result = await client16k.synthesize({
      text: 'مرحبا، هذا اختبار للصوت بصيغة PCM',
      requestId: 'test-pcm-16k'
    });

    // Save PCM file
    fs.writeFileSync('test-16khz.pcm', result);
    console.log(`PCM 16kHz saved: test-16khz.pcm (${result.length} bytes)`);
    
    // To play: ffplay -f s16le -ar 16000 -ac 1 test-16khz.pcm
    console.log('To play: ffplay -f s16le -ar 16000 -ac 1 test-16khz.pcm');

  } catch (error) {
    console.error('PCM 16kHz test failed:', error);
  } finally {
    client16k.disconnect();
  }

  console.log('\n---\n');

  // Test 16-bit PCM at 8kHz
  console.log('Testing 16-bit PCM at 8kHz...');
  const client8k = new XTTSClient({
    apiKey: 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI',
    voice: 'fahd',
    serverUrl: 'wss://xttsws.xcai.io',
    audioFormat: {
      format: 'pcm',
      sampleRate: 8000,
      bitrate: 64000
    }
  });

  try {
    await client8k.connect();
    console.log('Connected with PCM 8kHz format');

    // Test synthesis
    const result = await client8k.synthesize({
      text: 'مرحبا، هذا اختبار للصوت بصيغة PCM بتردد 8 كيلوهرتز',
      requestId: 'test-pcm-8k'
    });

    // Save PCM file
    fs.writeFileSync('test-8khz.pcm', result);
    console.log(`PCM 8kHz saved: test-8khz.pcm (${result.length} bytes)`);
    
    // To play: ffplay -f s16le -ar 8000 -ac 1 test-8khz.pcm
    console.log('To play: ffplay -f s16le -ar 8000 -ac 1 test-8khz.pcm');

  } catch (error) {
    console.error('PCM 8kHz test failed:', error);
  } finally {
    client8k.disconnect();
  }

  console.log('\n---\n');

  // Compare with MP3 format
  console.log('Testing standard MP3 format for comparison...');
  const clientMP3 = new XTTSClient({
    apiKey: 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI',
    voice: 'fahd',
    serverUrl: 'wss://xttsws.xcai.io'
    // No audioFormat = defaults to MP3
  });

  try {
    await clientMP3.connect();
    console.log('Connected with MP3 format (default)');

    // Test synthesis
    const result = await clientMP3.synthesize({
      text: 'مرحبا، هذا اختبار للصوت بصيغة MP3',
      requestId: 'test-mp3'
    });

    // Save MP3 file
    fs.writeFileSync('test-mp3.mp3', result);
    console.log(`MP3 saved: test-mp3.mp3 (${result.length} bytes)`);

  } catch (error) {
    console.error('MP3 test failed:', error);
  } finally {
    clientMP3.disconnect();
  }
}

// Run tests
testPCMFormat().catch(console.error);