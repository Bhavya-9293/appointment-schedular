import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Doctor } from './doctor.entity';
import { DoctorsService } from './doctors.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';

@Controller('doctors')
export class DoctorsController {
  constructor(private readonly service: DoctorsService) {}

  @Post()
  create(@Body() dto: CreateDoctorDto): Promise<Doctor> {
    return this.service.create(dto);
  }

  @Get()
  findAll(): Promise<Doctor[]> {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Doctor> {
    return this.service.findOne(id);
  }

  @Get(':id/address')
  async getAddress(@Param('id', new ParseUUIDPipe()) id: string): Promise<{ address: string | null }> {
    const doctor = await this.service.findOne(id);
    return { address: doctor.address ?? null };
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDoctorDto,
  ): Promise<Doctor> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
