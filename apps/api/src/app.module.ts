import { Module } from '@nestjs/common';
import { DatabaseService } from './db/database.service';
import { SolverClientService } from './solver/solver-client.service';
import { SwapsController } from './swaps/swaps.controller';
import { SwapsGateway } from './swaps/swaps.gateway';
import { SwapsService } from './swaps/swaps.service';

@Module({
  controllers: [SwapsController],
  providers: [
    DatabaseService,
    SolverClientService,
    SwapsGateway,
    SwapsService,
  ],
})
export class AppModule {}
