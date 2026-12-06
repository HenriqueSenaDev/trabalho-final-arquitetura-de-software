import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

/** Valida os DTOs da Entrada HTTP e responde 400 com uma mensagem por campo, em português. */
export function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException(messages(errors)),
  });
}

function messages(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    if (error.children?.length) return messages(error.children, field);
    if (error.constraints?.whitelistValidation) return [`O campo ${field} não existe.`];
    return [`O campo ${field} é inválido.`];
  });
}
