import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { HolderContext } from '../acesso-conta/holder-context';
import { Holder } from '../entrada-http/session.guard';
import { RestoreBundleUseCase } from './restore-bundle.use-case';

/** restore(context, bundleId): pede a recuperação de um ponto de backup do próprio titular. */
@Controller('recovery')
export class RecoveryController {
  constructor(private readonly restoreBundle: RestoreBundleUseCase) {}

  @Post('bundles/:bundleId/restore')
  @HttpCode(HttpStatus.ACCEPTED)
  restore(@Holder() context: HolderContext, @Param('bundleId') bundleId: string) {
    return this.restoreBundle.execute({ holderId: context.holderId, bundleId });
  }
}
