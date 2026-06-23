import {
  Body,
  Param,
  Controller,
  Get,
  Post,
  Put,
  Query,
  Delete,
} from '@nestjs/common';
import { UserService } from './user.service';
// import { User } from './user';
import { CreateUserDto } from './dto/create-user-dto';
import { QueryUserDto } from './dto/query-user-dto';

@Controller('user')
// 主要就是对外请求接口
export class UserController {
  constructor(private readonly userService: UserService) {}
  @Get('/userinfo')
  getUser(): string {
    return this.userService.userinform();
  }

  @Post('/Addcreate')
  createUser(@Body() user: CreateUserDto) {
    return this.userService.create(user);
  }

  @Get('/user/:id')
  getUserById(@Param('id') id: string) {
    return this.userService.getUserById(id);
  }
  @Get('/list')
  getList(@Query() query: QueryUserDto) {
    return this.userService.getqueryList(query);
  }

  @Put('/user/:id')
  updateUser(@Param('id') id: string, @Body() user: CreateUserDto) {
    return this.userService.updateUser(id, user);
  }

  @Delete('/user/:id')
  deleteUser(@Param('id') id: string) {
    return this.userService.deleteUser(id);
  }
}
