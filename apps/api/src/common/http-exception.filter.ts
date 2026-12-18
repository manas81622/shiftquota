import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Global exception filter.
 * - HttpExceptions < 500 keep their (intentional, user-facing) payload, e.g. 409
 *   compliance violations shown in the console toast.
 * - Anything >= 500 or unexpected is logged server-side with its stack and
 *   returned as a generic message, so DB errors, solver URLs, and stack traces
 *   never reach the client.
 */
@Catch()
export class SanitizedExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      this.logger.error('Non-HTTP exception', exception instanceof Error ? exception.stack : String(exception));
      return;
    }
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status < 500) {
        const body = exception.getResponse();
        res
          .status(status)
          .json(typeof body === 'string' ? { statusCode: status, message: body } : body);
        return;
      }
      this.logger.error(
        req.method + ' ' + req.originalUrl + ' -> ' + status,
        exception.stack,
      );
      res.status(status).json({
        statusCode: status,
        message:
          status === 503
            ? safeServiceUnavailableMessage(exception)
            : 'Internal server error',
      });
      return;
    }

    this.logger.error(
      req.method + ' ' + req.originalUrl + ' -> 500',
      exception instanceof Error ? exception.stack : String(exception),
    );
    res.status(500).json({ statusCode: 500, message: 'Internal server error' });
  }
}

/**
 * 503s are only ever raised by our own code with fixed, non-sensitive messages
 * (solver unavailable, write auth not configured). Pass those through so the
 * client sees the real reason; fall back to a generic message otherwise.
 */
const SAFE_503_MESSAGES = new Set([
  'Solver service unavailable',
  'Write authentication is not configured',
]);

function safeServiceUnavailableMessage(exception: HttpException): string {
  const body = exception.getResponse();
  const message =
    typeof body === 'string'
      ? body
      : typeof (body as { message?: unknown }).message === 'string'
        ? ((body as { message: string }).message)
        : '';
  if (SAFE_503_MESSAGES.has(message)) {
    return message === 'Solver service unavailable'
      ? 'Solver service unavailable, please try again shortly'
      : message;
  }
  return 'Service unavailable, please try again shortly';
}
