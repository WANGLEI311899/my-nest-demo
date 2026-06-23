import { Injectable } from '@nestjs/common';
import { CreatePostDto } from './dto/create-post-dto';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PostService {
  constructor(private readonly prismaService: PrismaService) {}
  async createPost(createPostDto: CreatePostDto) {
    // Implementation for creating a post
    const post = await this.prismaService.post.create({
      data: {
        title: createPostDto.title,
        content: createPostDto.content,
        published: createPostDto.published,
        authorId: createPostDto.authorId,
      },
    });
    return { message: 'Post created successfully', data: post };
  }
}
