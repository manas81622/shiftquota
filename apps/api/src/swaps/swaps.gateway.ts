import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { allowedCorsOrigins } from '../common/cors';

@WebSocketGateway({
  cors: {
    origin: allowedCorsOrigins(),
    methods: ['GET', 'POST'],
  },
})
export class SwapsGateway {
  @WebSocketServer()
  server?: Server;

  emitBoardUpdated(payload: Record<string, unknown>): void {
    this.server?.emit('swap:board_updated', {
      ...payload,
      timestamp: new Date().toISOString(),
    });
  }

  emitProposalsUpdated(payload: Record<string, unknown>): void {
    this.server?.emit('swap:proposals_updated', {
      ...payload,
      timestamp: new Date().toISOString(),
    });
  }

  emitSwapExecuted(payload: Record<string, unknown>): void {
    this.server?.emit('swap:executed', {
      ...payload,
      timestamp: new Date().toISOString(),
    });
  }
}
