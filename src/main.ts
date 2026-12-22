import { ConfigService } from '@nestjs/config';
import { createApp } from './bootstrap';

async function bootstrap() {
  const app = await createApp();
  const config = app.get(ConfigService);
  const port = Number(config.get<string | number>('PORT') ?? 3000);
  await app.listen(port);
}

void bootstrap();
