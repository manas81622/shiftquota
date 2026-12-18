import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const PG_INT_MAX = 2147483647;

export class WeekStartQueryDto {
  /** ISO date (YYYY-MM-DD) of the Monday that starts the dining week. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'weekStart must be an ISO date (YYYY-MM-DD)',
  })
  weekStart?: string;
}

export class CreateSwapRequestDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PG_INT_MAX)
  shiftId!: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  preferredStations?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ExecuteProposalDto {
  /** Free-text label recorded in swap_audit_log.executed_by. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[A-Za-z0-9 ._@:-]+$/, {
    message: 'executedBy may only contain letters, digits, spaces and . _ @ : -',
  })
  executedBy?: string;
}
