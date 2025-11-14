const { XTTSClient } = require('xtts-sdk');

/**
 * Low-latency streaming TTS integration for Jambonz
 * 
 * This implementation maintains a persistent WebSocket connection
 * and streams text incrementally for real-time synthesis.
 */
const ttsStreamingXTTS = async(logger, socket, url) => {
  // Parse parameters from URL
  const params = url.split('?')[1]?.split('&').reduce((acc, curr) => {
    const [key, value] = curr.split('=');
    acc[key] = decodeURIComponent(value);
    return acc;
  }, {}) || {};

  const {
    voice = 'fahd',
    sampleRate = '16000',
    format = 'pcm', // Use PCM for lower latency
    serverUrl = 'wss://xttsws.xcai.io',
    apiKey = process.env.XTTS_API_KEY
  } = params;

  // Configure for low-latency PCM output
  const audioFormat = {
    format: format,
    sampleRate: parseInt(sampleRate),
    bitrate: 128000
  };

  // Create XTTS client with streaming configuration
  const xttsClient = new XTTSClient({
    apiKey,
    voice,
    serverUrl,
    audioFormat,
    connectionTimeout: 15000,
    autoReconnect: true
  });

  // Track connection state
  let isConnected = false;
  let streamingEnabled = false;
  
  // Buffer management
  let textBuffer = '';
  let flushTimer = null;
  
  // Performance tracking
  let lastSynthesisTime = null;
  let firstChunkTime = null;
  
  // Auto-flush based on punctuation
  const shouldFlush = (text) => {
    return /[.!?。！？]/.test(text);
  };

  // Keep-alive mechanism
  let keepAliveInterval = null;

  // Setup event handlers
  xttsClient.on('connected', () => {
    logger.info('XTTS client connected', { voice, format, sampleRate });
    isConnected = true;
    
    // Enable streaming mode for low latency
    xttsClient.enableStreamingMode();
  });

  xttsClient.on('streamingEnabled', () => {
    logger.info('Streaming mode enabled');
    streamingEnabled = true;
    
    // Send connection info to jambonz
    socket.send(JSON.stringify({
      type: 'connect',
      data: {
        sample_rate: audioFormat.sampleRate,
        base64_encoding: false,
        audio_format: audioFormat.format
      }
    }));

    // Start keep-alive (send space every 10 seconds if no activity)
    keepAliveInterval = setInterval(() => {
      if (textBuffer.length === 0) {
        xttsClient.sendText(' ');
      }
    }, 10000);
  });

  xttsClient.on('audioChunk', (chunk) => {
    // Track first chunk latency
    if (lastSynthesisTime && !firstChunkTime) {
      firstChunkTime = Date.now();
      const latency = firstChunkTime - lastSynthesisTime;
      logger.info('First audio chunk latency', {
        latencyMs: latency,
        chunkSize: chunk.audio.length
      });
    }
    
    // Send raw PCM audio directly to jambonz
    socket.send(chunk.audio, { binary: true });
  });

  xttsClient.on('complete', (data) => {
    // Handle final chunk if any
    if (data.audio && data.audio.length > 0) {
      socket.send(data.audio, { binary: true });
    }
    
    // Reset timing tracking
    firstChunkTime = null;
  });

  xttsClient.on('error', (error) => {
    logger.error('XTTS streaming error', { 
      error: error.message,
      code: error.code,
      category: error.category 
    });
    socket.send(JSON.stringify({ error: error.message }));
  });

  xttsClient.on('disconnected', (code, reason) => {
    logger.info('XTTS disconnected', { code, reason });
    isConnected = false;
    streamingEnabled = false;
  });

  // Connect to XTTS
  try {
    await xttsClient.connect();
  } catch (err) {
    logger.error('Failed to connect to XTTS', { error: err.message });
    socket.close();
    return;
  }

  // Handle messages from jambonz
  socket.on('message', async(data, isBinary) => {
    try {
      if (!isBinary) {
        const obj = JSON.parse(data.toString());
        const { type } = obj;
        
        logger.debug('Received message from jambonz', { type, hasText: !!obj.text });

        switch (type) {
          case 'stream':
            if (!streamingEnabled) {
              logger.warn('Received stream before streaming enabled');
              return;
            }
            
            const { text } = obj;
            textBuffer += text;
            
            // Track synthesis start time
            if (!lastSynthesisTime) {
              lastSynthesisTime = Date.now();
            }
            
            // Auto-flush on punctuation for lower latency
            if (shouldFlush(textBuffer)) {
              logger.debug('Auto-flushing on punctuation', { 
                bufferLength: textBuffer.length,
                preview: textBuffer.substring(0, 50)
              });
              
              xttsClient.sendText(textBuffer);
              textBuffer = '';
              lastSynthesisTime = Date.now();
              firstChunkTime = null;
            } else {
              // Set timer for delayed flush (200ms)
              clearTimeout(flushTimer);
              flushTimer = setTimeout(() => {
                if (textBuffer.length > 0) {
                  logger.debug('Timer flush', { 
                    bufferLength: textBuffer.length,
                    preview: textBuffer.substring(0, 50)
                  });
                  
                  xttsClient.sendText(textBuffer);
                  textBuffer = '';
                  lastSynthesisTime = Date.now();
                  firstChunkTime = null;
                }
              }, 200);
            }
            break;
            
          case 'flush':
            if (textBuffer.length > 0) {
              logger.debug('Manual flush', { 
                bufferLength: textBuffer.length,
                preview: textBuffer.substring(0, 50)
              });
              
              xttsClient.sendText(textBuffer, true); // Force flush
              textBuffer = '';
              lastSynthesisTime = Date.now();
              firstChunkTime = null;
            } else {
              // Send flush even with empty buffer to force synthesis
              xttsClient.sendText('', true);
            }
            break;
            
          case 'stop':
            terminateSocket(socket, xttsClient, keepAliveInterval, flushTimer);
            break;
            
          default:
            logger.warn('Unknown message type', { type });
        }
      }
    } catch (err) {
      logger.error('Error processing jambonz message', { error: err.message });
    }
  });

  socket.on('error', (err) => {
    logger.error('Jambonz socket error', { error: err.message });
  });

  socket.on('close', (data) => {
    logger.info('Jambonz socket closed', { data });
    terminateSocket(socket, xttsClient, keepAliveInterval, flushTimer);
  });

  socket.on('end', (err) => {
    logger.info('Socket closed from jambonz', { error: err?.message });
    terminateSocket(socket, xttsClient, keepAliveInterval, flushTimer);
  });
};

const terminateSocket = (socket, xttsClient, keepAliveInterval, flushTimer) => {
  // Clear timers
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
  }
  if (flushTimer) {
    clearTimeout(flushTimer);
  }
  
  // Disconnect XTTS client
  if (xttsClient) {
    xttsClient.disconnect();
  }
};

module.exports = ttsStreamingXTTS;