import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';

/**
 * A doctor's bookable configuration. `availableDays` stores weekday numbers
 * (0=Sun..6=Sat) joined as CSV — works portably across SQLite and Postgres.
 */
@Entity('doctors')
@Unique(['name'])
export class Doctor {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  specialization!: string | null;

  @Column({ type: 'varchar', length: 250, nullable: true })
  address!: string | null;

  /** CSV of weekday numbers, e.g. "1,2,3,4,5,6" for Mon–Sat. */
  @Column({
    type: 'simple-array',
    transformer: {
      to: (value: number[] | null) => value ?? [],
      from: (value: string[] | null) => (value ?? []).map((v) => Number(v)),
    },
  })
  availableDays!: number[];

  @Column({ type: 'varchar', length: 5 })
  startTime!: string; // 'HH:mm'

  @Column({ type: 'varchar', length: 5 })
  endTime!: string; // 'HH:mm'

  @Column({ type: 'int' })
  slotDurationMinutes!: number;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
