import { Inject, Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { authConfig, AuthConfig } from '../../config/configuration';

@Injectable()
export class PasswordService {
  /** Lazily computed hash used to equalize timing when the email is unknown. */
  private dummyHash?: Promise<string>;

  constructor(@Inject(authConfig.KEY) private readonly config: AuthConfig) {}

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.config.bcryptSaltRounds);
  }

  verify(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Performs a comparison against a throwaway hash so that "unknown email"
   * and "wrong password" take roughly the same time (limits user enumeration).
   */
  async verifyAgainstDummy(password: string): Promise<false> {
    this.dummyHash ??= bcrypt.hash('sparkconnect-timing-equalizer', this.config.bcryptSaltRounds);
    await bcrypt.compare(password, await this.dummyHash);
    return false;
  }
}
