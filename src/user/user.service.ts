import { Injectable } from '@nestjs/common';
// import { User } from './user';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user-dto.js';
import { QueryUserDto } from './dto/query-user-dto';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  userinform(): string {
    return '这是用户模块23456';
  }

  async create(dto: CreateUserDto) {
    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: dto.password,
        role: dto.role ?? 'user',
      },
    });
    return { success: true, data: user };
  }

  // async createUser(user: CreateUserDto) {
  //   const newUser = await this.prisma.user.create({
  //     data: {
  //       email: user.email ?? `${user.name}@example.com`,
  //       name: user.name,
  //       password: 'default123', // 实际项目应该加密
  //     },
  //   });
  //   return {
  //     success: true,
  //     message: `${user.name}-成功了`,
  //     data: newUser,
  //   };
  // }
  getUserById(id: string) {
    return {
      success: true,
      message: `'wwww-${id}`,
      data: {
        id: id,
        name: '张三',
        age: 18,
        email: '',
      },
    };
  }
  getqueryList(query: QueryUserDto) {
    const { page = '1', pageSize = '10', name, role } = query;
    return {
      success: true,
      message: `查询成功`,
      data: {
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        name: name || '',
        role: role || '',
      },
    };
  }
  updateUser(id: string, user: CreateUserDto) {
    // const index = this.users.findIndex((u) => u.id === id);
    // if (index === -1) {
    //   return {
    //     success: false,
    //     message: `用户${id}不存在`,
    //   };
    // }
    return {
      success: true,
      message: `用户${id}更新成功`,
      data: {
        id: id,
        name: user.name,
        email: user.email,
      },
    };
  }
  deleteUser(id: string) {
    return {
      success: true,
      message: `用户${id}删除成功`,
    };
  }
}
