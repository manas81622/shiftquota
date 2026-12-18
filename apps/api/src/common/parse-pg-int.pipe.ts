import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const PG_INT_MAX = 2147483647;

/**
 * Parses a positive PostgreSQL INTEGER path param. Unlike ParseIntPipe, this
 * rejects values above 2^31-1 with 400 instead of letting Postgres throw
 * "integer out of range" (which surfaced as HTTP 500).
 */
@Injectable()
export class ParsePgIntPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (!/^\d{1,10}$/.test(value)) {
      throw new BadRequestException('Validation failed (positive integer is expected)');
    }
    const n = Number(value);
    if (n < 1 || n > PG_INT_MAX) {
      throw new BadRequestException('Validation failed (id out of range)');
    }
    return n;
  }
}
