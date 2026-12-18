import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const PG_INT_MAX = 2147483647;

/** True only for real calendar dates in YYYY-MM-DD form (rejects e.g. 2026-02-30). */
export function isRealIsoDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

@ValidatorConstraint({ name: 'isRealIsoDate', async: false })
export class IsRealIsoDateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return isRealIsoDate(value);
  }
  defaultMessage(): string {
    return 'weekStart must be a real calendar date (YYYY-MM-DD)';
  }
}

export class WeekStartQueryDto {
  /** ISO date (YYYY-MM-DD) of the Monday that starts the dining week. */
  @IsOptional()
  @Validate(IsRealIsoDateConstraint)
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
