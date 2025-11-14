const WebSocket = require('ws');

/**
 * Diagnostic script to test server streaming support
 */

async function diagnoseStreaming() {
  console.log('🔍 Diagnosing XTTS Server Streaming Support\n');
  
  const serverUrl = 'wss://xttsws.xcai.io';
  const apiKey = 'xtts_UFh-rC48yYa3ieYCePlRqwlykus1IukK_rdogfQqDTI';
  
  console.log(`Server: ${serverUrl}`);
  console.log(`API Key: ${apiKey.substring(0, 20)}...`);
  
  const ws = new WebSocket(`${serverUrl}?apiKey=${apiKey}`);
  
  let testStep = 0;
  
  ws.on('open', () => {
    console.log('\n✅ Connected to server\n');
    
    // Test 1: Standard connect (should work)
    console.log('Test 1: Standard connect message');
    ws.send(JSON.stringify({
      action: 'connect',
      voice: 'fahd'
    }));
    testStep = 1;
  });
  
  ws.on('message', (data) => {
    const message = JSON.parse(data.toString());
    console.log(`📨 Received: ${JSON.stringify(message)}`);
    
    if (testStep === 1 && message.type === 'ready') {
      console.log('✅ Standard connect works\n');
      
      // Test 2: Streaming mode connect
      console.log('Test 2: Streaming mode connect');
      ws.send(JSON.stringify({
        action: 'connect',
        voice: 'fahd',
        mode: 'stream'
      }));
      testStep = 2;
    } else if (testStep === 2) {
      if (message.type === 'ready') {
        console.log('✅ Streaming mode accepted!\n');
        
        // Test 3: Stream action
        console.log('Test 3: Stream action');
        ws.send(JSON.stringify({
          action: 'stream',
          text: 'Hello world'
        }));
        testStep = 3;
      } else if (message.type === 'error') {
        console.log('❌ Streaming mode not supported\n');
        testResults();
      }
    } else if (testStep === 3) {
      if (message.type === 'audio') {
        console.log('✅ Stream action works!\n');
        
        // Test 4: Flush action
        console.log('Test 4: Flush action');
        ws.send(JSON.stringify({
          action: 'flush',
          text: ''
        }));
        testStep = 4;
      } else if (message.type === 'error') {
        console.log('❌ Stream action not supported\n');
        testResults();
      }
    } else if (testStep === 4) {
      if (message.type === 'audio' || message.type === 'complete') {
        console.log('✅ Flush action works!\n');
        testResults();
      } else if (message.type === 'error') {
        console.log('❌ Flush action not supported\n');
        testResults();
      }
    }
  });
  
  ws.on('error', (error) => {
    console.error('❌ WebSocket error:', error.message);
  });
  
  ws.on('close', (code, reason) => {
    console.log(`\n📴 Connection closed: ${code} - ${reason}`);
  });
  
  function testResults() {
    console.log('\n📊 Diagnosis Results:');
    console.log('─'.repeat(40));
    
    if (testStep >= 3) {
      console.log('✅ Server supports streaming mode!');
      console.log('   - Streaming connect: ✓');
      console.log('   - Stream action: ✓');
      if (testStep >= 4) {
        console.log('   - Flush action: ✓');
      }
    } else {
      console.log('❌ Server does NOT support streaming mode');
      console.log('   - Standard mode: ✓');
      console.log('   - Streaming mode: ✗');
      console.log('\n📝 The server needs to be updated with:');
      console.log('   1. StreamingSessionManager');
      console.log('   2. Support for mode:"stream" in connect');
      console.log('   3. Support for action:"stream" and "flush"');
    }
    
    console.log('\n✨ Diagnosis complete');
    ws.close();
  }
  
  // Timeout after 10 seconds
  setTimeout(() => {
    console.log('\n⏱️ Test timeout');
    testResults();
    ws.close();
  }, 10000);
}

// Run diagnosis
diagnoseStreaming().catch(console.error);