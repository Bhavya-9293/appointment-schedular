import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Doctor } from '../doctors/doctor.entity';
import { Appointment } from './appointment.entity';
import { DoctorLeave } from './doctor-leave.entity';
import { ClinicHoliday } from './clinic-holiday.entity';
import { AppointmentsController } from './appointments.controller';
import { DoctorLeavesController } from './doctor-leaves.controller';
import { AdminController } from './admin.controller';
import { AppointmentsService } from './appointments.service';
import { AvailabilityService } from './availability.service';
import { DoctorLeavesService } from './doctor-leaves.service';

@Module({
  imports: [TypeOrmModule.forFeature([Appointment, Doctor, DoctorLeave, ClinicHoliday])],
  controllers: [AppointmentsController, DoctorLeavesController, AdminController],
  providers: [AppointmentsService, AvailabilityService, DoctorLeavesService],
  exports: [AppointmentsService, AvailabilityService],
})
export class AppointmentsModule {}
