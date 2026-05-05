import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { timeToMinutes } from '../../utils/date.util';
import { Doctor } from './doctor.entity';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';

@Injectable()
export class DoctorsService {
  constructor(
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
  ) {}

  async create(dto: CreateDoctorDto): Promise<Doctor> {
    this.validateWindow(dto.startTime, dto.endTime, dto.slotDurationMinutes);
    
    // Check for existing doctor with same name
    const existing = await this.doctors.findOne({ where: { name: dto.name } });
    if (existing) {
      throw new BadRequestException(`Doctor named "${dto.name}" already exists`);
    }
    
    const doctor = this.doctors.create({
      name: dto.name,
      specialization: dto.specialization ?? null,
      address: dto.address ?? null,
      availableDays: [...new Set(dto.availableDays)].sort((a, b) => a - b),
      startTime: dto.startTime,
      endTime: dto.endTime,
      slotDurationMinutes: dto.slotDurationMinutes,
      active: dto.active ?? true,
    });
    return this.doctors.save(doctor);
  }

  findAll(): Promise<Doctor[]> {
    return this.doctors.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<Doctor> {
    const doctor = await this.doctors.findOne({ where: { id } });
    if (!doctor) throw new NotFoundException(`Doctor ${id} not found`);
    return doctor;
  }

  async update(id: string, dto: UpdateDoctorDto): Promise<Doctor> {
    const doctor = await this.findOne(id);
    const merged = { ...doctor, ...dto };
    this.validateWindow(merged.startTime, merged.endTime, merged.slotDurationMinutes);
    if (dto.availableDays) {
      merged.availableDays = [...new Set(dto.availableDays)].sort((a, b) => a - b);
    }
    Object.assign(doctor, merged);
    return this.doctors.save(doctor);
  }

  async remove(id: string): Promise<void> {
    const result = await this.doctors.delete(id);
    if (!result.affected) throw new NotFoundException(`Doctor ${id} not found`);
  }

  private validateWindow(start: string, end: string, slotMins: number): void {
    if (timeToMinutes(start) >= timeToMinutes(end)) {
      throw new BadRequestException('startTime must be before endTime');
    }
    if ((timeToMinutes(end) - timeToMinutes(start)) < slotMins) {
      throw new BadRequestException('Working window is shorter than one slot');
    }
  }
}
