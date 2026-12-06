import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { HolderContext } from '../acesso-conta/holder-context';
import { ResolveSessionUseCase } from '../acesso-conta/resolve-session.use-case';

type AuthorizedRequest = Request & { holder?: HolderContext };

const PUBLIC_ROUTE = 'public-route';

/** Rota acessível sem sessão (só a recuperação de acesso). */
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

/**
 * Adaptador HTTP da Entrada: toda rota exige sessão válida, salvo as
 * marcadas com @Public. authorize(token) resolve o titular, que é sempre o
 * da sessão, nunca o informado pelo cliente.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly resolveSession: ResolveSessionUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthorizedRequest>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    request.holder = await this.authorize(scheme === 'Bearer' ? token : null, routeOf(request));
    return true;
  }

  async authorize(token: string | null, route: string): Promise<HolderContext> {
    const holder = await this.resolveSession.execute({ token, route });
    if (!holder) {
      throw new UnauthorizedException('Sessão inválida ou encerrada.');
    }
    return holder;
  }
}

/** Padrão da rota (`GET /health-records/:id`), sem identificadores nem conteúdo. */
function routeOf(request: Request): string {
  const path = (request.route as { path?: unknown } | undefined)?.path;
  return `${request.method} ${typeof path === 'string' ? path : request.path}`;
}

/** Titular autenticado da requisição, resolvido pela SessionGuard. */
export const Holder = createParamDecorator((_data: unknown, context: ExecutionContext): HolderContext => {
  const holder = context.switchToHttp().getRequest<AuthorizedRequest>().holder;
  if (!holder) throw new UnauthorizedException('Sessão inválida ou encerrada.');
  return holder;
});
