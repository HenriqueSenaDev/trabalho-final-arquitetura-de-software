import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import {
  AccessDeniedError,
  DomainError,
  NotFoundError,
  ServiceUnavailableError,
} from '../infra/errors';

/** Traduz os erros das regras para HTTP, na borda da aplicação. */
@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter {
  catch(error: DomainError, host: ArgumentsHost): void {
    const status =
      error instanceof NotFoundError
        ? HttpStatus.NOT_FOUND
        : error instanceof AccessDeniedError
          ? HttpStatus.UNAUTHORIZED
          : error instanceof ServiceUnavailableError
            ? HttpStatus.SERVICE_UNAVAILABLE
            : HttpStatus.UNPROCESSABLE_ENTITY;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ statusCode: status, message: error.message });
  }
}
