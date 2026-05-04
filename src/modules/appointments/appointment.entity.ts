import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Doctor } from '../doctors/doctor.entity';

export type AppointmentStatus = 'BOOKED' | 'CANCELLED';

@Entity('appointments')
@Unique('UQ_doctor_date_slot', ['doctorId', 'appointmentDate', 'slotTime'])
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  doctorId!: string;

  @ManyToOne(() => Doctor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'doctorId' })
  doctor!: Doctor;

  /** Phone number is the unique patient identifier per requirements. */
  @Index()
  @Column({ type: 'varchar', length: 20 })
  patientPhone!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  patientName!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  reason!: string | null;

  /** ISO date `YYYY-MM-DD`. */
  @Index()
  @Column({ type: 'varchar', length: 10 })
  appointmentDate!: string;

  /** `HH:mm` 24h slot start time. */
  @Column({ type: 'varchar', length: 5 })
  slotTime!: string;

  @Column({ type: 'varchar', length: 16, default: 'BOOKED' })
  status!: AppointmentStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
