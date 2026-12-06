import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { HolderContext, Session } from '../acesso-conta/holder-context';
import { RecoverAccessUseCase } from '../acesso-conta/recover-access.use-case';
import { RevokeDeviceUseCase } from '../acesso-conta/revoke-device.use-case';
import { RecoverDto } from './dto/holders.dto';
import { Holder, Public } from './session.guard';

@Controller('holders')
export class HoldersController {
  constructor(
    private readonly recoverAccess: RecoverAccessUseCase,
    private readonly revokeDevice: RevokeDeviceUseCase,
  ) {}

  /** recover(proof, deviceId): Session. Abre a sessão do aparelho. */
  @Public()
  @Post('recover')
  recover(@Body() body: RecoverDto): Promise<Session> {
    return this.recoverAccess.execute(body);
  }

  /** revoke(context, deviceId): o aparelho sai (ou é dado como perdido) e deixa de receber avisos. */
  @Delete('me/devices/:deviceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@Holder() context: HolderContext, @Param('deviceId') deviceId: string): Promise<void> {
    return this.revokeDevice.execute({ holderId: context.holderId, deviceId });
  }
}
