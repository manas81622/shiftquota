FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:4003
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SHIFTQUOTA_API_KEY=
ENV NEXT_PUBLIC_SHIFTQUOTA_API_KEY=$NEXT_PUBLIC_SHIFTQUOTA_API_KEY
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=builder /app/package*.json ./
# Runtime only needs production dependencies (not typescript, tailwind, etc.).
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/.next ./.next
RUN chown -R node:node /app/.next
USER node
EXPOSE 3003
CMD ["npm", "run", "start"]
