import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { conflict } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AccountStatus } from './account-status.enum';
import { normalizeEmail, normalizeName } from './email.util';
import { User } from './entities/user.entity';

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id } });
  }

  /** Loads a user including the password hash, for credential checks only. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: normalizeEmail(email) })
      .getOne();
  }

  async emailExists(email: string): Promise<boolean> {
    return (await this.users.count({ where: { email: normalizeEmail(email) } })) > 0;
  }

  async create(input: CreateUserInput): Promise<User> {
    const email = normalizeEmail(input.email);
    if (await this.emailExists(email)) {
      throw this.emailTaken();
    }

    const entity = this.users.create({
      firstName: normalizeName(input.firstName),
      lastName: normalizeName(input.lastName),
      email,
      passwordHash: input.passwordHash,
      status: AccountStatus.Active,
    });

    try {
      const saved = await this.users.save(entity);
      // Re-read so the returned entity carries DB defaults and no password hash.
      return (await this.findById(saved.id)) as User;
    } catch (error) {
      // Guards against a race between the existence check and the insert.
      if (
        error instanceof QueryFailedError &&
        /UNIQUE constraint failed: users\.email/i.test(error.message)
      ) {
        throw this.emailTaken();
      }
      throw error;
    }
  }

  private emailTaken() {
    return conflict(
      ErrorCode.EmailAlreadyRegistered,
      'An account with this email address already exists',
    );
  }
}
