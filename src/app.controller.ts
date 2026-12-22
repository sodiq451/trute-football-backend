import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiInternalError,
  ApiTooManyRequestsError,
} from './swagger/api-responses';
import { AppService } from './app.service';

@ApiTags('System')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Liveness check',
    description: 'Returns a plain-text greeting to confirm the API is running.',
  })
  @ApiOkResponse({
    description: 'Service is running.',
    schema: { type: 'string', example: 'Hello World!' },
  })
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getHello(): string {
    return this.appService.getHello();
  }
}
