// src/user/dto/create-user.dto.ts
export class CreateUserDto {
  name: string;
  email: string;
  password: string;
  role?: string;
}
// src/user/dto/update-user.dto.ts
export class UpdateUserDto {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
}
// src/user/dto/query-user.dto.ts
// 分页查询的请求参数结构
// 对应接口：GET /user/list?page=1&pageSize=10&name=大伟&role=admin

