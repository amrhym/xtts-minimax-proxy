const WebSocket = require('ws');

/**
 * XTTS streaming handler that works EXACTLY like ElevenLabs
 * Drop-in replacement for ttsStreamingElevenlabs
 */
const ttsStreamingXTTS = async(logger, socket, url) => {
  // Extract params from URL (exactly like ElevenLabs)
  const params = url.split('?')[1].split('&').reduce((acc, curr) => {
    const [key, value] = curr.split('=');
    acc[key] = value;
    return acc;
  }, {});

  const { voice } = params;
  const base64_encoding = false;

  // Build XTTS URL (like ElevenLabs builds their URL)
  const xttsUrl = `wss://xttsws.xcai.io`;
  logger.info({ xttsUrl }, 'xttsUrl');

  // Create WebSocket to XTTS (like ellSocket)
  const xttsSocket = new WebSocket(xttsUrl);

  // Binary message handler (exactly like ElevenLabs)
  xttsSocket
    .on('message', (buffer, isBinary) => {
      try {
        if (!isBinary) {
          const xttsData = JSON.parse(buffer.toString());
          const { type, data, error } = xttsData;
          
          if (type === 'audio' || type === 'complete') {
            // XTTS sends base64 encoded audio in JSON
            const audio = data?.audio;
            if (audio) {
              if (base64_encoding) {
                socket.send(JSON.stringify({
                  type: 'data',
                  data: { audio }
                }));
              } else {
                // Convert base64 to binary (like ElevenLabs)
                socket.send(Buffer.from(audio, 'base64'), { binary: true });
              }
            }
          } else if (type === 'error') {
            logger.error({ error: data }, 'ttsStreamingXTTS: error');
            socket.send(JSON.stringify({ error: data.message }));
          }
        } else {
          // If XTTS sends binary directly (future support)
          socket.send(buffer, { binary: true });
        }
      } catch (err) {
        // Handle any raw binary data
        socket.send(buffer, { binary: true });
      }
    })
    .on('open', () => {
      logger.info('ttsStreamingXTTS: socket opened');
      socket.xttsSocket = xttsSocket;

      // Send initial configuration
      xttsSocket.send(JSON.stringify({
        action: 'connect',
        voice: voice || 'fahd',
        mode: 'stream',
        audioFormat: {
          format: 'pcm',
          sampleRate: 16000,
          bitrate: 128000
        }
      }));

      // Wait for ready signal
      xttsSocket.once('message', (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'ready') {
          // Send connection info to Jambonz (exactly like ElevenLabs)
          socket.send(JSON.stringify({
            type: 'connect',
            data: {
              sample_rate: 16000,
              base64_encoding
            }
          }));

          // Keep-alive timer (exactly like ElevenLabs)
          socket.timer = setInterval(() => {
            xttsSocket.send(JSON.stringify({ 
              action: 'stream',
              text: ' ' 
            }));
          }, 10000);
        }
      });
    })
    .on('error', (err) => {
      logger.error({ err }, 'ttsStreamingXTTS: error');
    })
    .on('close', (data) => {
      logger.info({ data }, 'ttsStreamingXTTS: close');
      socket.xttsSocket = null;
      socket.close();
      if (socket.timer) {
        clearInterval(socket.timer);
        socket.timer = null;
      }
    })
    .on('end', (err) => {
      logger.info({ err }, 'ttsStreamingXTTS: socket closed from XTTS');
    });

  // Handle messages from Jambonz (exactly like ElevenLabs)
  socket.on('message', async(data, isBinary) => {
    try {
      if (!isBinary) {
        const obj = JSON.parse(data.toString());
        const { type } = obj;
        logger.info({ obj }, 'received JSON message from jambonz');

        switch (type) {
          case 'stream':
            const { text } = obj;
            // Send text with space (exactly like ElevenLabs)
            socket.xttsSocket.send(JSON.stringify({ 
              action: 'stream',
              text: `${text} ` 
            }));
            break;
          case 'flush':
            // Send flush command
            socket.xttsSocket.send(JSON.stringify({ 
              action: 'flush',
              text: ' ' 
            }));
            break;
          case 'stop':
            terminateSocket(socket);
            break;
          default:
            break;
        }
      }
    } catch (err) {
      logger.error({ err }, 'ttsStreamingXTTS: error');
    }
  });

  socket.on('error', (err) => {
    logger.error({ err }, 'ttsStreamingXTTS: jambonz error');
  });
  socket.on('close', (data) => {
    logger.info({ data }, 'ttsStreamingXTTS: jambonz close');
    terminateSocket(socket);
  });
  socket.on('end', (err) => {
    logger.error({ err }, 'ttsStreamingXTTS: socket closed from jambonz');
    terminateSocket(socket);
  });
};

// Terminate socket (exactly like ElevenLabs)
const terminateSocket = (socket) => {
  if (socket.xttsSocket) {
    // Send empty text to flush (like ElevenLabs)
    socket.xttsSocket.send(JSON.stringify({ 
      action: 'stream',
      text: '' 
    }));
    socket.xttsSocket.close();
    socket.xttsSocket = null;
  }
  if (socket.timer) {
    clearInterval(socket.timer);
    socket.timer = null;
  }
};

module.exports = ttsStreamingXTTS;