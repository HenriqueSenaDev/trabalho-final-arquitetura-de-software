import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { HolderContext } from '../acesso-conta/holder-context';
import { CreateHealthRecordUseCase } from '../historico/create-health-record.use-case';
import { DeleteHealthRecordUseCase } from '../historico/delete-health-record.use-case';
import { FinalizeExamUseCase } from '../historico/finalize-exam.use-case';
import { GetHealthRecordUseCase } from '../historico/get-health-record.use-case';
import { OpenAttachmentUseCase } from '../historico/open-attachment.use-case';
import { RequestAttachmentUploadUseCase } from '../historico/request-attachment-upload.use-case';
import { SaveTreatmentUseCase } from '../historico/save-treatment.use-case';
import { UpdateHealthRecordUseCase } from '../historico/update-health-record.use-case';
import {
  CloseTreatmentDto,
  CreateHealthRecordDto,
  FinalizeExamDto,
  RequestUploadDto,
  SaveTreatmentDto,
  UpdateHealthRecordDto,
} from './dto/health-records.dto';
import { Holder } from './session.guard';

const Id = () => Param('id', ParseUUIDPipe);

/**
 * Recebe os comandos autenticados do Histórico (consultas, exames com
 * anexos e tratamentos) e encaminha cada um ao seu caso de uso.
 */
@Controller()
export class HealthRecordsController {
  constructor(
    private readonly createHealthRecord: CreateHealthRecordUseCase,
    private readonly getHealthRecord: GetHealthRecordUseCase,
    private readonly updateHealthRecord: UpdateHealthRecordUseCase,
    private readonly deleteHealthRecord: DeleteHealthRecordUseCase,
    private readonly requestAttachmentUpload: RequestAttachmentUploadUseCase,
    private readonly finalizeExam: FinalizeExamUseCase,
    private readonly openAttachment: OpenAttachmentUseCase,
    private readonly saveTreatment: SaveTreatmentUseCase,
  ) {}

  @Post('health-records')
  create(@Holder() context: HolderContext, @Body() body: CreateHealthRecordDto) {
    return this.createHealthRecord.execute({ holderId: context.holderId, ...body });
  }

  @Get('health-records/:id')
  get(@Holder() context: HolderContext, @Id() id: string) {
    return this.getHealthRecord.execute({ holderId: context.holderId, id });
  }

  @Patch('health-records/:id')
  update(@Holder() context: HolderContext, @Id() id: string, @Body() body: UpdateHealthRecordDto) {
    return this.updateHealthRecord.execute({ holderId: context.holderId, id, ...body });
  }

  @Delete('health-records/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Holder() context: HolderContext, @Id() id: string): Promise<void> {
    return this.deleteHealthRecord.execute({ holderId: context.holderId, id });
  }

  /** Passo 1 do exame: URL temporária para o aplicativo enviar o arquivo. */
  @Post('health-records/uploads')
  requestUpload(@Holder() context: HolderContext, @Body() body: RequestUploadDto) {
    return this.requestAttachmentUpload.execute({ holderId: context.holderId, metadata: body });
  }

  /** Passo 2 do exame: registra o exame com os arquivos enviados, depois de conferi-los. */
  @Post('health-records/exams')
  finalize(@Holder() context: HolderContext, @Body() body: FinalizeExamDto) {
    const { files, ...exam } = body;
    return this.finalizeExam.execute({ holderId: context.holderId, exam, keys: files });
  }

  @Get('health-records/attachments/:id')
  open(@Holder() context: HolderContext, @Id() attachmentId: string) {
    return this.openAttachment.execute({ holderId: context.holderId, attachmentId });
  }

  @Post('treatments')
  createTreatment(@Holder() context: HolderContext, @Body() body: SaveTreatmentDto) {
    return this.saveTreatment.execute({ holderId: context.holderId, ...body });
  }

  @Put('treatments/:id')
  reviseTreatment(@Holder() context: HolderContext, @Id() id: string, @Body() body: SaveTreatmentDto) {
    return this.saveTreatment.execute({ holderId: context.holderId, id, ...body });
  }

  @Post('treatments/:id/close')
  closeTreatment(@Holder() context: HolderContext, @Id() id: string, @Body() body: CloseTreatmentDto) {
    return this.saveTreatment.execute({ holderId: context.holderId, id, closeAt: body.closeAt });
  }
}
