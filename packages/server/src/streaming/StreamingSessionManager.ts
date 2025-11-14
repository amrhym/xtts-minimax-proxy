/**
 * Streaming Session Manager
 * 
 * Manages persistent WebSocket connections to Minimax for low-latency streaming.
 * Maintains a single connection per client for continuous text-to-speech synthesis.
 */

import WebSocket from 'ws';
import { log } from '../utils/logger';
import { AudioSetting } from '../protocol/types';

const COMPONENT = 'StreamingSessionManager';

export interface StreamingSession {
  clientId: string;
  minimaxWs: WebSocket;
  isStreaming: boolean;
  audioFormat: AudioSetting;
  voiceId: string;
  lastActivity: number;
  textBuffer: string;
  flushTimer?: NodeJS.Timeout;
}

export class StreamingSessionManager {
  private sessions = new Map<string, StreamingSession>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Cleanup inactive sessions every 30 seconds
    this.cleanupInterval = setInterval(() => {
      this.cleanupInactiveSessions();
    }, 30000);
  }

  /**
   * Create a new streaming session
   */
  public createSession(
    clientId: string,
    minimaxWs: WebSocket,
    voiceId: string,
    audioFormat: AudioSetting
  ): StreamingSession {
    // Clean up existing session if any
    if (this.sessions.has(clientId)) {
      this.closeSession(clientId);
    }

    const session: StreamingSession = {
      clientId,
      minimaxWs,
      isStreaming: false,
      audioFormat,
      voiceId,
      lastActivity: Date.now(),
      textBuffer: ''
    };

    this.sessions.set(clientId, session);

    log.info('Created streaming session', COMPONENT, {
      clientId,
      voiceId,
      audioFormat: audioFormat.format,
      sampleRate: audioFormat.sample_rate
    });

    return session;
  }

  /**
   * Get an existing session
   */
  public getSession(clientId: string): StreamingSession | undefined {
    const session = this.sessions.get(clientId);
    if (session) {
      session.lastActivity = Date.now();
    }
    return session;
  }

  /**
   * Buffer text for streaming
   */
  public bufferText(clientId: string, text: string): void {
    const session = this.sessions.get(clientId);
    if (!session) {
      throw new Error(`No session found for client ${clientId}`);
    }

    session.textBuffer += text;
    session.lastActivity = Date.now();

    // Clear existing flush timer
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
    }

    // Auto-flush on punctuation
    if (this.shouldFlush(session.textBuffer)) {
      this.flushBuffer(clientId);
    } else {
      // Set timer for delayed flush (200ms)
      session.flushTimer = setTimeout(() => {
        this.flushBuffer(clientId);
      }, 200);
    }
  }

  /**
   * Flush buffered text
   */
  public flushBuffer(clientId: string): void {
    const session = this.sessions.get(clientId);
    if (!session || session.textBuffer.length === 0) {
      return;
    }

    const text = session.textBuffer;
    session.textBuffer = '';

    // Clear flush timer
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = undefined;
    }

    // Send to Minimax
    if (session.minimaxWs.readyState === WebSocket.OPEN) {
      const message = {
        event: 'task_continue',
        text: text
      };

      session.minimaxWs.send(JSON.stringify(message));
      session.isStreaming = true;

      log.debug('Flushed text to Minimax', COMPONENT, {
        clientId,
        textLength: text.length,
        preview: text.substring(0, 50)
      });
    }
  }

  /**
   * Check if text should be auto-flushed
   */
  private shouldFlush(text: string): boolean {
    // Flush on sentence endings and Arabic punctuation
    return /[.!?。！？]/.test(text);
  }

  /**
   * Send keep-alive to maintain connection
   */
  public sendKeepAlive(clientId: string): void {
    const session = this.sessions.get(clientId);
    if (!session) {
      return;
    }

    if (session.minimaxWs.readyState === WebSocket.OPEN) {
      // Send space to keep connection alive
      const message = {
        event: 'task_continue',
        text: ' '
      };
      session.minimaxWs.send(JSON.stringify(message));
      session.lastActivity = Date.now();
    }
  }

  /**
   * Close a streaming session
   */
  public closeSession(clientId: string): void {
    const session = this.sessions.get(clientId);
    if (!session) {
      return;
    }

    // Clear timers
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
    }

    // Close Minimax connection
    if (session.minimaxWs.readyState === WebSocket.OPEN) {
      session.minimaxWs.send(JSON.stringify({ event: 'task_finish' }));
      session.minimaxWs.close();
    }

    this.sessions.delete(clientId);

    log.info('Closed streaming session', COMPONENT, { clientId });
  }

  /**
   * Clean up inactive sessions
   */
  private cleanupInactiveSessions(): void {
    const now = Date.now();
    const timeout = 60000; // 1 minute

    for (const [clientId, session] of this.sessions) {
      if (now - session.lastActivity > timeout) {
        log.info('Cleaning up inactive session', COMPONENT, {
          clientId,
          inactiveFor: now - session.lastActivity
        });
        this.closeSession(clientId);
      }
    }
  }

  /**
   * Shutdown all sessions
   */
  public shutdown(): void {
    clearInterval(this.cleanupInterval);

    for (const clientId of this.sessions.keys()) {
      this.closeSession(clientId);
    }
  }
}