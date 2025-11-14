# XTTS Server with Streaming Support
FROM node:18-alpine

# Install required packages
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    && rm -rf /var/cache/apk/*

WORKDIR /app

# Copy package files
COPY packages/server/package*.json ./
RUN npm ci --production

# Copy server files
COPY packages/server/dist ./dist
COPY packages/server/voice-mapping.json ./voice-mapping.json 2>/dev/null || :

# Create default voice mapping if not exists
RUN if [ ! -f voice-mapping.json ]; then \
    echo '{"emma":"ada_audio_35737f2a-7db1-11f0-8b0b-fe2a4cfcd352","fahd":"moss_audio_35736e9c-7d11-11f0-bb73-1e2a4cfcd245","sophia":"luna_audio_35758cf8-7db8-11f0-b5a6-de2a4cfcd246"}' > voice-mapping.json; \
    fi

# Environment variables with defaults
ENV PORT=8080
ENV HOST=0.0.0.0
ENV LOG_LEVEL=info
ENV NODE_ENV=production

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').request('http://localhost:8080/health', (res) => process.exit(res.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1)).end()"

# Start server
CMD ["npm", "start"]