import { Body, Controller, Post } from '@nestjs/common';
import { RagdbService } from './ragdb.service';
@Controller('ragdb')
export class RagdbController {
  constructor(private readonly ragdbServic: RagdbService) {}
  @Post('load')
  loadDocument(
    @Body()
    body: {
      documents: { id: string; content: string; source: string }[];
    },
  ) {
    return this.ragdbServic.loadDocuments(body.documents);
  }

  @Post('query')
  query(
    @Body()
    body: {
      question: string;
      category?: string;
      topK?: number;
    },
  ) {
    return this.ragdbServic.query(body.question, body.category, body.topK);
  }
}
