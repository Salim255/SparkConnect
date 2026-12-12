import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum RefreshTokenRevocationReason {
  /** Exchanged for a new token during normal rotation. */
  Rotated = 'rotated',
  /** The user signed out of this session. */
  Logout = 'logout',
  /** The user signed out of every session. */
  LogoutAll = 'logout_all',
  /** A previously rotated token was replayed — the whole family is revoked. */
  ReuseDetected = 'reuse_detected',
  /** The token expired and was cleaned up when presented. */
  Expired = 'expired',
  /** The account is no longer allowed to hold sessions. */
  AccountInactive = 'account_inactive',
}

/**
 * One refresh token in a rotation chain. All tokens issued from a single
 * sign-in share a `familyId`, which represents the user's session.
 * Only a SHA-256 hash of the token is persisted.
 */
@Entity({ name: 'refresh_tokens' })
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_refresh_tokens_user_id')
  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_refresh_tokens_user_id' })
  user?: User;

  @Index('IDX_refresh_tokens_family_id')
  @Column({ name: 'family_id', type: 'varchar', length: 36 })
  familyId: string;

  @Index('UQ_refresh_tokens_token_hash', { unique: true })
  @Column({ name: 'token_hash', type: 'varchar', length: 64 })
  tokenHash: string;

  @Column({ name: 'expires_at', type: 'datetime' })
  expiresAt: Date;

  @Column({ name: 'revoked_at', type: 'datetime', nullable: true })
  revokedAt: Date | null;

  @Column({ name: 'revoked_reason', type: 'varchar', length: 32, nullable: true })
  revokedReason: RefreshTokenRevocationReason | null;

  @Column({ name: 'replaced_by_token_id', type: 'varchar', length: 36, nullable: true })
  replacedByTokenId: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
