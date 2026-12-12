import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { User } from '../users/entities/user.entity';

/** Every TypeORM entity. Register new entities here. */
export const entities = [User, RefreshToken];
