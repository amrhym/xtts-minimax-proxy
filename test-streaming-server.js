#!/usr/bin/env node

/**
 * Test script to run the server locally and verify streaming mode
 */

const { spawn } = require('child_process');
const WebSocket = require('ws');

// Start the server
console.log('Starting XTTS server...');
const serverProcess = spawn('npm', ['start'], {
  cwd: '/home/ubuntu/xtts-minimax-proxy/packages/server',
  env: {
    ...process.env,
    PORT: '8081',
    LOG_LEVEL: 'debug',
    AUTHORIZED_API_KEYS: 'test-key-123'
  }
});

serverProcess.stdout.on('data', (data) => {
  console.log(`[SERVER] ${data}`);
});

serverProcess.stderr.on('data', (data) => {
  console.error(`[SERVER ERROR] ${data}`);
});

// Wait for server to start
setTimeout(async () => {
  console.log('\nTesting streaming mode...');
  
  try {
    // Connect to server
    const ws = new WebSocket('ws://localhost:8081?apiKey=test-key-123');
    
    ws.on('open', () => {
      console.log('✅ Connected to server');
      
      // Send connect with streaming mode
      ws.send(JSON.stringify({
        action: 'connect',
        voice: 'fahd',
        mode: 'stream',
        audioFormat: {
          format: 'pcm',
          sampleRate: 16000
        }
      }));
    });
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        console.log('📨 Received:', message.type);
        
        if (message.type === 'ready') {
          console.log('✅ Server ready for streaming');
          
          // Test streaming
          ws.send(JSON.stringify({
            action: 'stream',
            text: 'Hello '
          }));
          
          setTimeout(() => {
            ws.send(JSON.stringify({
              action: 'stream',
              text: 'world!'
            }));
          }, 500);
          
          setTimeout(() => {
            ws.send(JSON.stringify({
              action: 'flush'
            }));
          }, 1000);
        } else if (message.type === 'audio') {
          console.log('🎵 Audio chunk received');
        } else if (message.type === 'error') {
          console.error('❌ Error:', message.data);
        }
      } catch (e) {
        console.log('Binary data received (audio)');
      }
    });
    
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
    
    ws.on('close', () => {
      console.log('Connection closed');
      process.exit(0);
    });
    
  } catch (error) {
    console.error('Test failed:', error);
    process.exit(1);
  }
  
}, 3000);

// Handle cleanup
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  serverProcess.kill();
  process.exit(0);
});