import { ExceptionFilter, Catch, ArgumentsHost } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const ctxResponse = ctx.getResponse<Response>();
    const status = exception.getStatus();

    const errorResponse = exception.getResponse() as {
      message: any;
      data: any;
      error: string;
    };
    const { message, data } = errorResponse;

    const statusValue = status >= 400 && status < 600 ? true : false;

    ctxResponse.status(status).json({
      error: statusValue,
      message,
      data: data ?? null,
    });
  }
}

export class Http200Exception extends HttpException {
  constructor(message: string | Record<string, any>) {
    super(message, HttpStatus.OK);
  }
}

export class Http400Exception extends HttpException {
  constructor(message: string | Record<string, any>) {
    super(message, HttpStatus.BAD_REQUEST);
  }
}
