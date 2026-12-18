import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ParsePgIntPipe } from '../common/parse-pg-int.pipe';
import { ApiAuthGuard } from '../common/guards/api-auth.guard';
import {
  CreateSwapRequestDto,
  ExecuteProposalDto,
  WeekStartQueryDto,
} from './dto';
import { SwapsService } from './swaps.service';

@Controller()
export class SwapsController {
  constructor(private readonly swapsService: SwapsService) {}

  @Get('health')
  getHealth() {
    return this.swapsService.getHealth();
  }

  @Get('workers')
  getWorkers(@Query() query: WeekStartQueryDto) {
    return this.swapsService.getWorkers(query.weekStart);
  }

  @Get('shifts')
  getShifts(@Query() query: WeekStartQueryDto) {
    return this.swapsService.getShifts(query.weekStart);
  }

  @Get('swaps/proposals')
  getProposals() {
    return this.swapsService.getProposals();
  }

  // Mutating endpoints require x-api-key / Bearer SHIFTQUOTA_API_KEY unless DEMO_AUTH_BYPASS=true.
  @UseGuards(ApiAuthGuard)
  @Post('swaps/requests')
  createSwapRequest(@Body() body: CreateSwapRequestDto) {
    return this.swapsService.createSwapRequest(body);
  }

  // Solver runs are CPU-heavy: allow at most 10 discover calls per minute per IP.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(ApiAuthGuard)
  @Post('swaps/discover')
  discoverProposals() {
    return this.swapsService.discoverProposals();
  }

  @UseGuards(ApiAuthGuard)
  @Post('swaps/proposals/:id/execute')
  executeProposal(
    @Param('id', ParsePgIntPipe) id: number,
    @Body() body: ExecuteProposalDto,
  ) {
    return this.swapsService.executeProposal(id, body?.executedBy || 'one-tap-console');
  }

  @Get('swaps/audit')
  getAuditLog() {
    return this.swapsService.getAuditLog();
  }
}
