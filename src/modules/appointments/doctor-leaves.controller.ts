import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CreateClinicHolidayDto } from './dto/create-clinic-holiday.dto';
import { CreateDoctorLeaveDto } from './dto/create-doctor-leave.dto';
import { DoctorLeavesService } from './doctor-leaves.service';

@Controller()
export class DoctorLeavesController {
  constructor(private readonly leaveService: DoctorLeavesService) {}

  @Post('doctors/:id/leaves')
  createLeave(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateDoctorLeaveDto,
  ) {
    return this.leaveService.createLeave(id, dto);
  }

  @Get('doctors/:id/leaves')
  listLeaves(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.leaveService.findLeaves(id);
  }

  @Post('clinic/holidays')
  createHoliday(@Body() dto: CreateClinicHolidayDto) {
    return this.leaveService.createClinicHoliday(dto);
  }

  @Post('clinic/closures')
  createClosure(@Body() dto: CreateClinicHolidayDto) {
    return this.leaveService.createClinicHoliday(dto);
  }

  @Get('clinic/holidays')
  getHolidays() {
    return this.leaveService.getHolidays();
  }

  @Get('clinic/closures')
  getClosures() {
    return this.leaveService.getClosures();
  }

  @Delete('clinic/holidays/:id')
  deleteHoliday(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.leaveService.removeClinicHoliday(id);
  }
}
