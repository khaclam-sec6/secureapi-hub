import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

/** Single error shape for every response; never leaks stack traces or DB errors. */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { requestId?: string }>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';
    if (exception instanceof HttpException) {
      const body = exception.getResponse() as any;
      message = Array.isArray(body?.message)
        ? body.message.join('; ')
        : (body?.message ?? exception.message);
    } else {
      this.logger.error(exception);
    }

    res.status(status).json({
      success: false,
      error: { statusCode: status, message },
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
      path: req.url,
    });
  }
}
