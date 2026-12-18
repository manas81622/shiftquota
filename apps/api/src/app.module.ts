import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DatabaseService } from './db/database.service';
import { SolverClientService } from './solver/solver-client.service';
import { SwapsController } from './swaps/swaps.controller';
import { SwapsGateway } from './swaps/swaps.gateway';
import { SwapsService } from './swaps/swaps.service';

@Module({
  imports: [
    // Per-IP rate limit for all HTTP routes (default 120 requests / 60 s).
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.RATE_LIMIT_TTL_MS || 60_000),
        limit: Number(process.env.RATE_LIMIT_MAX || 120),
      },
    ]),
  ],
  controllers: [SwapsController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    DatabaseService,
    SolverClientService,
    SwapsGateway,
    SwapsService,
  ],
})
export class AppModule {}
