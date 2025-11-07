# Multi-stage Dockerfile for BonusBhaiChat
# Stage 1: Build React Frontend
FROM node:18-alpine AS frontend-build

WORKDIR /app

# Copy frontend package files
COPY frontend/package*.json ./
RUN npm install

# Copy frontend source
COPY frontend/ ./

# Build with /support as the base path
ENV PUBLIC_URL=/support
ENV REACT_APP_BASE_PATH=/support
RUN npm run build

# Stage 2: Backend Production
FROM node:18-alpine

WORKDIR /backend

# Copy backend package files
COPY backend/package*.json ./
RUN npm install --production

# Copy backend source
COPY backend/ ./

# Copy built frontend from previous stage
COPY --from=frontend-build /app/build ./build

# Create uploads directory
RUN mkdir -p uploads && chmod 777 uploads

# Expose port
EXPOSE 5000

# Start server
CMD ["node", "server.js"]
