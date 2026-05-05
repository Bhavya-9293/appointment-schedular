import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';

@Entity('clinic_holidays')
@Unique(['startDate', 'endDate', 'type'])
export class ClinicHoliday {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 10 })
  startDate!: string;

  @Column({ type: 'varchar', length: 10 })
  endDate!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  name!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'holiday' })
  type!: 'holiday' | 'closure' | 'emergency';

  @Column({ type: 'boolean', default: false })
  emergency!: boolean;

  @Column({ type: 'boolean', default: true })
  closed!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
