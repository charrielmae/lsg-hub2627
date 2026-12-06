import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../auth.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers['authorization'];
    const isSseStream =
      typeof request.url === 'string' && request.url.includes('/hub/stream');
    const queryToken: string | undefined =
      isSseStream && typeof request.query?.token === 'string'
        ? request.query.token
        : undefined;

    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : queryToken?.trim();

    if (!token) {
      throw new UnauthorizedException('Missing or invalid Authorization token');
    }

    const user = await this.authService.verifyToken(token);
    request.user = user;
    return true;
  }
}
