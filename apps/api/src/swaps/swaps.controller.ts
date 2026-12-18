import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { SwapsService } from './swaps.service';

@Controller()
export class SwapsController {
  constructor(private readonly swapsService: SwapsService) {}

  @Get('health')
  getHealth() {
    return this.swapsService.getHealth();
  }

  @Get('workers')
  getWorkers(@Query('weekStart') weekStart?: string) {
    return this.swapsService.getWorkers(weekStart);
  }

  @Get('shifts')
  getShifts(@Query('weekStart') weekStart?: string) {
    return this.swapsService.getShifts(weekStart);
  }

  @Get('swaps/proposals')
  getProposals() {
    return this.swapsService.getProposals();
  }

  @Post('swaps/requests')
  createSwapRequest(
    @Body()
    body: {
      shiftId: number;
      preferredStations?: string[];
      note?: string;
    },
  ) {
    return this.swapsService.createSwapRequest(body);
  }

  @Post('swaps/discover')
  discoverProposals() {
    return this.swapsService.discoverProposals();
  }

  @Post('swaps/proposals/:id/execute')
  executeProposal(
    @Param('id', ParseIntPipe) id: number,
    @Body() body?: { executedBy?: string },
  ) {
    return this.swapsService.executeProposal(id, body?.executedBy || 'one-tap-console');
  }

  @Get('swaps/audit')
  getAuditLog() {
    return this.swapsService.getAuditLog();
  }
}
